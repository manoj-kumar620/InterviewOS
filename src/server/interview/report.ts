import { and, eq } from "drizzle-orm";
import { criterionLabels, interviewTypes, type Plan, type Turn } from "../../lib/interview.ts";
import type { AnswerReview, Report } from "../../lib/report.ts";
import { answerScore, competencyScores } from "../../lib/scoring.ts";
import { average } from "../../lib/utils.ts";
import { createClient } from "../ai/client.ts";
import { evaluate, type Grade, type Item } from "../ai/evaluate.ts";
import type { Db } from "../db/index.ts";
import { interview } from "../db/schema.ts";
import { aiErrorMessage, AppError } from "../errors.ts";
import { getProfile } from "../profile.ts";
import { spendQuota } from "../quota.ts";
import { findInterview, turnsOf } from "./service.ts";
import { saveUsage } from "./usage.ts";

const mine = (userId: string, id: string) => and(eq(interview.id, id), eq(interview.userId, userId));

/** One item per planned question that was answered, with its follow-ups. */
export function itemsOf(plan: Plan, turns: Turn[]) {
  const items: (Item & { at: [number, number] })[] = [];
  plan.rounds.forEach((round, r) => round.questions.forEach((planned, q) => {
    const exchange = turns.filter((t) => t.round === r && t.question === q);
    // The closing line shares the last question's position; it is not part of the exchange.
    while (exchange.at(-1)?.speaker === "interviewer") exchange.pop();
    if (exchange.some((t) => t.speaker === "candidate")) {
      items.push({ id: items.length, at: [r, q], round: round.kind, competency: planned.competency, question: exchange[0].text, exchange: exchange.map(({ speaker, text }) => ({ speaker, text })) });
    }
  }));
  return items;
}

export function toReview(item: ReturnType<typeof itemsOf>[number], grade: Grade): AnswerReview {
  const said = item.exchange.filter((e) => e.speaker === "candidate").map((e) => e.text).join("\n");
  return {
    round: item.round,
    at: item.at,
    question: item.question,
    competency: item.competency as AnswerReview["competency"],
    ratings: grade.ratings,
    score: answerScore(grade.ratings, item.round),
    feedback: grade.feedback,
    improvement: grade.improvement,
    // Only show a quote the candidate really said.
    quote: said.includes(grade.quote) ? grade.quote : "",
    topic: grade.topic,
    correct: grade.correct,
    missing: grade.missing,
    incorrect: grade.incorrect,
    strong: grade.strong,
    idealAnswer: grade.idealAnswer,
    structure: grade.structure,
    keyPoints: grade.keyPoints,
    related: grade.related,
  };
}

/** Ends the interview and scores it. Safe to call again: a finished report is returned as it is. */
export async function createReport(db: Db, userId: string, id: string, assess = evaluate): Promise<Report> {
  const row = await findInterview(db, userId, id);
  if (row.report) return row.report;
  const turns = await turnsOf(db, userId, id);

  const items = itemsOf(row.plan, turns);
  if (!items.length) throw new AppError("Answer at least one question before asking for a scorecard.");
  await spendQuota(db, userId, "report");

  let result;
  const usage = { input: 0, output: 0 };
  try {
    // `at` is bookkeeping the model does not need.
    result = await assess({ language: row.language, difficulty: row.difficulty, targetRole: row.config?.role || (await getProfile(db, userId)).targetRole, items: items.map(({ id, round, competency, question, exchange }) => ({ id, round, competency, question, exchange })) }, createClient(usage));
  } catch (error) {
    console.error("Evaluation failed:", error instanceof Error ? error.message : error);
    throw new AppError(aiErrorMessage(error, "Your answers are saved, but scoring did not finish. Try again."), 502);
  } finally {
    await saveUsage(db, id, "scoring", usage);
  }

  const answers: AnswerReview[] = items.map((item) => {
    const review = result.answers.find((a) => a.id === item.id);
    // A missing rating is never filled in with a guess.
    if (!review) throw new AppError("Scoring was incomplete. Your answers are saved, so try again.", 502);
    return toReview(item, review);
  });
  const report: Report = {
    summary: result.summary,
    strengths: result.strengths.slice(0, 3),
    weaknesses: result.weaknesses.slice(0, 3),
    suggestions: result.suggestions.slice(0, 3),
    answers,
    competencies: competencyScores(answers),
    overall: average(answers.map((a) => a.score)),
    answered: answers.length,
    planned: row.plan.rounds.reduce((n, r) => n + r.questions.length, 0),
  };
  await db.update(interview).set({ report, overallScore: report.overall, status: "completed", endedAt: new Date() }).where(mine(userId, id));
  return report;
}

export function reportMarkdown(row: { type: keyof typeof interviewTypes; language: string; createdAt: Date; report: Report }): string {
  const r = row.report;
  const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- None noted");
  return [
    `# InterviewOS scorecard: ${interviewTypes[row.type].title}`,
    `${row.createdAt.toISOString().slice(0, 10)} · ${row.language} · ${r.answered} of ${r.planned} questions answered`,
    `## Overall score: ${r.overall}/100`,
    r.summary,
    "## Strengths", list(r.strengths),
    "## Weaknesses", list(r.weaknesses),
    "## What to practise", list(r.suggestions.map((s) => `${s.title}: ${s.detail}`)),
    "## Answers",
    ...r.answers.flatMap((a, i) => [
      `### ${i + 1}. ${a.question}`,
      `Score ${a.score}/100 (${Object.entries(a.ratings).map(([key, value]) => `${criterionLabels[key]} ${value}/5`).join(", ")})`,
      ...(a.quote ? [`> ${a.quote.replaceAll("\n", " ")}`] : []),
      a.feedback,
      `Next time: ${a.improvement}`,
      ...(a.correct?.length ? ["**What you got right**", list(a.correct)] : []),
      ...(a.missing?.length ? ["**What was missed**", list(a.missing)] : []),
      ...(a.incorrect?.length ? ["**Incorrect statements**", list(a.incorrect)] : []),
      ...(a.idealAnswer ? ["**One strong way to answer**", a.idealAnswer] : []),
    ]),
    "## How scores are calculated",
    `Each answer is rated 1 to 5 by AI on the criteria shown with it, which differ for technical and non-technical questions. The overall score is the average of the answered questions. Scores are practice guidance based on the words said, not a hiring prediction.`,
  ].join("\n\n") + "\n";
}
