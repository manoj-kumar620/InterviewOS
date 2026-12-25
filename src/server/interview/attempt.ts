import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { MAX_ANSWER_CHARS } from "../../lib/interview.ts";
import type { AnswerReview, AttemptReview } from "../../lib/report.ts";
import { createClient } from "../ai/client.ts";
import { gradeAnswer } from "../ai/evaluate.ts";
import type { Db } from "../db/index.ts";
import { attempt, interview } from "../db/schema.ts";
import { aiErrorMessage, AppError } from "../errors.ts";
import { getProfile } from "../profile.ts";
import { spendQuota } from "../quota.ts";
import { toReview } from "./report.ts";
import { findInterview } from "./service.ts";
import { saveUsage } from "./usage.ts";

const input = z.object({
  round: z.number().int().min(0),
  question: z.number().int().min(0),
  answer: z.string().trim().min(1).max(MAX_ANSWER_CHARS),
  original: z.string().max(MAX_ANSWER_CHARS).nullish(),
});

/** The scored question at this position, or 404. Ownership is checked by findInterview. */
export async function scoredQuestion(db: Db, userId: string, id: string, round: number, question: number) {
  const row = await findInterview(db, userId, id);
  const first: AnswerReview | undefined = row.report?.answers.find((a) => a.at?.[0] === round && a.at[1] === question);
  if (!first) throw new AppError("That question has not been scored.", 404);
  const attempts = await db.select().from(attempt)
    .where(and(eq(attempt.interviewId, id), eq(attempt.round, round), eq(attempt.question, question)))
    .orderBy(asc(attempt.id));
  return { row, first, attempts };
}

export async function createAttempt(db: Db, userId: string, id: string, body: unknown, grade = gradeAnswer): Promise<AttemptReview> {
  const parsed = input.safeParse(body);
  if (!parsed.success) throw new AppError("Give an answer of up to 4000 characters.");
  const { round, question, answer, original } = parsed.data;
  const { row, first, attempts } = await scoredQuestion(db, userId, id, round, question);
  await spendQuota(db, userId, "attempt");

  // What was still missing before this go.
  const covered = new Set(attempts.flatMap((a) => a.review.resolved));
  const previouslyMissed = (first.missing ?? []).filter((m) => !covered.has(m));
  const item = { id: 0, at: [round, question] as [number, number], round: first.round, competency: first.competency, question: first.question, exchange: [{ speaker: "interviewer", text: first.question }, { speaker: "candidate", text: answer }] };
  let result;
  const usage = { input: 0, output: 0 };
  try {
    const targetRole = row.config?.role || (await getProfile(db, userId)).targetRole;
    result = await grade({ language: row.language, difficulty: row.difficulty, targetRole }, item, previouslyMissed, createClient(usage));
  } catch (error) {
    console.error("Grading failed:", error instanceof Error ? error.message : error);
    throw new AppError(aiErrorMessage(error, "Your answer was not scored. Try again."), 502);
  } finally {
    await saveUsage(db, id, "practice", usage);
  }
  const review = { ...toReview(item, result), resolved: previouslyMissed.filter((m) => result.resolved.includes(m)) };
  await db.insert(attempt).values({ interviewId: id, round, question, answer, original: original ?? null, review });
  return review;
}

/** Every reattempt by this user, newest first. */
export const attemptsOf = (db: Db, userId: string) =>
  db.select({ interviewId: attempt.interviewId, round: attempt.round, question: attempt.question, review: attempt.review })
    .from(attempt).innerJoin(interview, eq(attempt.interviewId, interview.id))
    .where(eq(interview.userId, userId)).orderBy(desc(attempt.id));
