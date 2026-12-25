// All scores are arithmetic on the model's 1-5 ratings, so they can be explained and checked.
import { criteriaFor, type RoundKind } from "./interview.ts";
import type { AnswerReview, Ratings, Report } from "./report.ts";
import { average } from "./utils.ts";

const percent = (rating: number) => ((Math.min(5, Math.max(1, Math.round(rating))) - 1) / 4) * 100;

/** 1 maps to 0 and 5 to 100, weighted by the criteria for that kind of round. */
export function answerScore(ratings: Ratings, kind: RoundKind): number {
  return Math.round(criteriaFor(kind).reduce((sum, c) => sum + (c.weight * percent(ratings[c.key])) / 100, 0));
}

export function competencyScores(answers: AnswerReview[]) {
  const groups = new Map<string, number[]>();
  for (const a of answers) groups.set(a.competency, [...(groups.get(a.competency) ?? []), a.score]);
  return [...groups].map(([name, scores]) => ({ name, score: average(scores) }));
}

export const verdict = (score: number) => (score >= 75 ? "Correct" : score >= 40 ? "Partly correct" : "Incomplete");

/** Session figures derived from the per-question reviews. Null when nothing measures it. */
export function sessionMetrics(report: Report) {
  const of = (keys: (a: AnswerReview) => string[]) => {
    const values = report.answers.flatMap((a) => keys(a).filter((k) => k in a.ratings).map((k) => percent(a.ratings[k])));
    return values.length ? average(values) : null;
  };
  const counts = { Correct: 0, "Partly correct": 0, Incomplete: 0 };
  for (const a of report.answers) counts[verdict(a.score)] += 1;
  // Best and worst topics, without listing one topic as both.
  const topics = report.answers.filter((a) => a.topic).map((a) => ({ name: a.topic!, score: a.score })).sort((x, y) => y.score - x.score);
  const half = Math.min(3, Math.ceil(topics.length / 2));
  return {
    counts,
    technical: of((a) => (a.round === "technical" ? ["accuracy", "understanding", "completeness"] : [])),
    communication: of(() => ["clarity", "structure"]),
    problemSolving: of((a) => [a.round === "technical" ? "understanding" : "reasoning"]),
    strongest: topics.slice(0, half),
    weakest: topics.slice(half).slice(-3).reverse(),
  };
}
