import Anthropic from "@anthropic-ai/sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { difficulties, durations, interviewTypes, MAX_ANSWER_CHARS, MAX_FOLLOWUPS, personalities, questionsPerRound, roundKinds, type InterviewType, type Shift, type Turn } from "../../lib/interview.ts";
import { industrySchema, nameSchema, skillsSchema } from "../../lib/career.ts";
import { experienceLevels, languages } from "../../lib/options.ts";
import { createClient } from "../ai/client.ts";
import { GeminiError } from "../ai/gemini.ts";
import { generatePlan, streamReply } from "../ai/interviewer.ts";
import { rememberCustom } from "../catalog.ts";
import type { Db } from "../db/index.ts";
import { interview, turn } from "../db/schema.ts";
import { aiErrorMessage, AppError } from "../errors.ts";
import { getProfile, getRoles } from "../profile.ts";
import { spendQuota } from "../quota.ts";
import { latestReadyResume } from "../resume/service.ts";
import { planFrom, savedQuestions } from "./bank.ts";
import { phrases, type Language } from "./phrases.ts";
import { saveUsage } from "./usage.ts";

export const createInput = z
  .object({
    type: z.enum([...roundKinds, "full"]),
    language: z.enum(languages),
    difficulty: z.enum(difficulties),
    focus: z.array(z.string().max(40)).max(8),
    // Anything left out comes from the saved profile.
    industry: industrySchema.default(""),
    role: nameSchema.or(z.literal("")).default(""),
    skills: skillsSchema.default([]),
    experience: z.enum(experienceLevels).or(z.literal("")).default(""),
    minutes: z.literal(durations).optional(),
    personality: z.enum(personalities).default("Professional"),
    useResume: z.boolean().default(true),
    // Saved questions cost no tokens, so new ones are only made when asked for or when too few are saved.
    freshQuestions: z.boolean().default(false),
  })
  .strict();

export const answerInput = z.object({ seq: z.number().int().min(0), answer: z.string().trim().min(1).max(MAX_ANSWER_CHARS), original: z.string().max(MAX_ANSWER_CHARS).nullish() }).strict();

const mine = (userId: string, id: string) => and(eq(interview.id, id), eq(interview.userId, userId));

export async function findInterview(db: Db, userId: string, id: string) {
  const [row] = await db.select().from(interview).where(mine(userId, id));
  if (!row) throw new AppError("Interview not found.", 404);
  return row;
}

export async function turnsOf(db: Db, userId: string, id: string): Promise<Turn[]> {
  await findInterview(db, userId, id);
  return db.select({ seq: turn.seq, speaker: turn.speaker, text: turn.text, round: turn.round, question: turn.question, followup: turn.followup, original: turn.original })
    .from(turn).where(eq(turn.interviewId, id)).orderBy(asc(turn.seq));
}

export const listInterviews = (db: Db, userId: string) => db.select().from(interview).where(eq(interview.userId, userId)).orderBy(desc(interview.createdAt));

export async function deleteInterview(db: Db, userId: string, id: string) {
  const rows = await db.delete(interview).where(mine(userId, id)).returning({ id: interview.id });
  if (!rows.length) throw new AppError("Interview not found.", 404);
}

export async function createInterview(db: Db, userId: string, request: z.input<typeof createInput>, plan = generatePlan) {
  const input = createInput.parse(request);
  const type: InterviewType = input.type;
  const allowed = interviewTypes[type].focus;
  let focus = input.focus.filter((f) => allowed.includes(f));
  if (!focus.length) focus = allowed;
  const rounds = type === "full" ? roundKinds.filter((k) => focus.some((f) => f.toLowerCase() === k)) : [type];
  const [profile, roles, latest] = await Promise.all([getProfile(db, userId), getRoles(db, userId), latestReadyResume(db, userId)]);
  const resume = input.useResume ? latest : null;
  const role = input.role || profile.targetRole;
  if (!resume && !role) throw new AppError("Upload a resume or add a target role first, so the questions can fit you.");
  const mine = roles.find((r) => r.role === role);
  const config = {
    role,
    industry: input.industry || mine?.industry || "",
    skills: input.role ? input.skills : mine?.skills ?? [],
    experience: input.experience || profile.experience,
    minutes: input.minutes ?? interviewTypes[type].minutes,
    personality: input.personality,
    useResume: !!resume,
    resumeSummary: resume?.analysis?.summary.slice(0, 600) ?? "",
  };
  const perRound = input.minutes ? questionsPerRound(input.minutes, rounds.length) : type === "full" ? 2 : 4;
  const saved = await savedQuestions(db, userId, { rounds, language: input.language, difficulty: input.difficulty, config });
  const usage = { input: 0, output: 0 };
  let questions = input.freshQuestions ? null : planFrom(saved, perRound);
  if (!questions) try {
    await spendQuota(db, userId, "interview");
    questions = await plan({
      rounds,
      questionsPerRound: perRound,
      language: input.language,
      difficulty: input.difficulty,
      focus: type === "full" ? [] : focus,
      targetRole: config.role,
      industry: config.industry,
      skills: config.skills,
      personality: config.personality,
      experience: config.experience,
      interests: profile.interests,
      resume: resume?.analysis ? { summary: resume.analysis.summary, skills: resume.skills ?? [], experience: resume.analysis.experience, gaps: resume.analysis.gaps } : null,
    }, createClient(usage));
  } catch (error) {
    console.error("Interview plan failed:", error instanceof Error ? error.message : error);
    // Out of tokens or the provider is down: a shorter interview from saved questions beats none.
    if (saved.every((r) => r.questions.length)) questions = { rounds: saved.map((r) => ({ kind: r.kind, questions: r.questions.slice(0, perRound) })) };
    else if (error instanceof AppError) throw error;
    else throw new AppError(aiErrorMessage(error, "The questions could not be prepared. Please try again."), 502);
  }

  const id = crypto.randomUUID();
  await db.insert(interview).values({ id, userId, type, language: input.language, difficulty: input.difficulty, plan: questions, config });
  if (role) await rememberCustom(db, userId, [config]);
  await saveUsage(db, id, "questions", usage);
  const opening = `${phrases[input.language].greeting} ${questions.rounds[0].questions[0].text}`;
  await db.insert(turn).values({ interviewId: id, seq: 0, speaker: "interviewer", text: opening, round: 0, question: 0 });
  return id;
}

// Models are asked to put it on its own line, but some write the sentence right after it.
const CONTROL = /^\s*(FOLLOWUP|NEXT (?:easier|same|harder))\b[\s:.\-]*(?=[^\s:.\-])/;

const outOfTokens = (error: unknown) => (error instanceof GeminiError && error.kind === "busy") || error instanceof Anthropic.RateLimitError;

export type AnswerEvent =
  | { delta: string }
  | { restart: true }
  | { done: true; turns: Turn[]; finished: boolean }
  | { error: string };

/**
 * Takes the answer to the interviewer turn `seq` and streams the reply.
 * Both turns are saved together once the reply is complete, so a failed request leaves nothing
 * behind and can simply be sent again; a repeat of a saved request returns what was saved.
 */
export async function* answerTurn(db: Db, userId: string, id: string, input: z.infer<typeof answerInput>, reply = streamReply): AsyncGenerator<AnswerEvent> {
  const row = await findInterview(db, userId, id);
  const turns = await turnsOf(db, userId, id);
  const current = turns.at(-1)!;
  const saved = (all: Turn[], finished: boolean): AnswerEvent => ({ done: true, turns: all, finished });
  if (input.seq < current.seq) return yield saved(turns, row.finished);
  if (row.finished || row.status !== "active") throw new AppError("This interview has ended.", 409);
  if (input.seq !== current.seq) throw new AppError("The interview is out of step. Reload the page.", 409);

  // Failed and parallel requests reach the model too, so every call counts.
  await spendQuota(db, userId, "reply");

  const answer: Turn = { seq: current.seq + 1, speaker: "candidate", text: input.answer, round: current.round, question: current.question, followup: current.followup, original: input.original ?? null };
  const planned = row.plan.rounds[current.round].questions[current.question];
  const followupsLeft = MAX_FOLLOWUPS - turns.filter((t) => t.speaker === "interviewer" && t.followup && t.round === current.round && t.question === current.question).length;

  // The reply starts with a control word; only what follows it is spoken.
  let buffer = "";
  let control: string | null = null;
  let spoken = "";
  const usage = { input: 0, output: 0 };
  try {
    for await (const part of reply({ language: row.language, question: planned.text, followupsLeft, turns: [...turns, answer], difficulty: row.difficulty, config: row.config }, createClient(usage))) {
      if ("restart" in part) {
        buffer = spoken = "";
        control = null;
        yield { restart: true };
        continue;
      }
      let text = part.text;
      if (control === null) {
        buffer += text;
        const match = buffer.match(CONTROL);
        if (!match) continue;
        control = match[1];
        text = buffer.slice(match[0].length);
      }
      // A follow-up beyond the limit is dropped, so do not show it.
      if (control.startsWith("FOLLOWUP") && followupsLeft <= 0) continue;
      if (text && /^(FOLLOWUP|NEXT)/.test(control)) {
        spoken += text;
        yield { delta: text };
      }
    }
  } catch (error) {
    console.error("Interview reply failed:", error instanceof Error ? error.message : error);
    // With the token limit used up, carry on to the next planned question without the AI.
    if (!outOfTokens(error)) {
      await saveUsage(db, id, "replies", usage);
      return yield { error: aiErrorMessage(error, "The interviewer did not respond. Your answer is kept, so send it again.") };
    }
    control = "NEXT same";
    spoken = "";
  }

  await saveUsage(db, id, "replies", usage);
  control ??= buffer.trim(); // a control word with nothing after it
  spoken = spoken.trim().slice(0, 600);
  const followup = !!control?.startsWith("FOLLOWUP") && followupsLeft > 0 && !!spoken;
  let next: Turn;
  let finished = false;
  if (followup) {
    next = { seq: answer.seq + 1, speaker: "interviewer", text: spoken, round: current.round, question: current.question, followup: true };
  } else {
    const shift = (control?.match(/^NEXT (easier|harder)/)?.[1] ?? "same") as Shift;
    const acknowledgement = control?.startsWith("NEXT") ? spoken : "";
    let { round, question } = current;
    let intro = "";
    question += 1;
    if (question >= row.plan.rounds[round].questions.length) {
      round += 1;
      question = 0;
      if (row.plan.rounds[round]) intro = phrases[row.language as Language].round[row.plan.rounds[round].kind];
    }
    finished = !row.plan.rounds[round];
    const asked = finished ? phrases[row.language as Language].closing : row.plan.rounds[round].questions[question][shift === "same" ? "text" : shift];
    next = {
      seq: answer.seq + 1, speaker: "interviewer", text: [acknowledgement, intro, asked].filter(Boolean).join(" "),
      round: finished ? current.round : round, question: finished ? current.question : question, followup: false,
    };
  }

  try {
    // One statement, so the pair is saved together or not at all.
    await db.insert(turn).values([answer, next].map((t) => ({ ...t, interviewId: id })));
  } catch (error) {
    // The same answer arrived twice at once and the other request saved first.
    const now = await turnsOf(db, userId, id);
    if (now.length > turns.length) return yield saved(now, (await findInterview(db, userId, id)).finished);
    throw error;
  }
  if (finished) await db.update(interview).set({ finished: true }).where(mine(userId, id));
  yield saved([...turns, answer, next], finished);
}
