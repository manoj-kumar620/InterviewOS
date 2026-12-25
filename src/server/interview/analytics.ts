import type { Report, Suggestion } from "../../lib/report.ts";
import { average } from "../../lib/utils.ts";

type Row = { createdAt: Date; endedAt: Date | null; overallScore: number | null; report: Report | null };

/** Everything here is derived from stored scorecards; nothing is estimated. Rows may be in any order. */
export function summarise(rows: Row[]) {
  const done = rows.filter((r): r is Row & { report: Report } => !!r.report).sort((a, b) => +a.createdAt - +b.createdAt);
  const history = new Map<string, number[]>();
  for (const row of done) for (const c of row.report.competencies) history.set(c.name, [...(history.get(c.name) ?? []), c.score]);
  const skills = [...history].map(([name, scores]) => ({
    name,
    score: scores.at(-1)!,
    change: scores.length > 1 ? scores.at(-1)! - scores.at(-2)! : null,
  })).sort((a, b) => a.score - b.score);

  const suggestions: Suggestion[] = [];
  for (const row of [...done].reverse().slice(0, 3)) {
    for (const s of row.report.suggestions) {
      if (!suggestions.some((x) => x.title.toLowerCase() === s.title.toLowerCase())) suggestions.push(s);
    }
  }
  return {
    trend: done.map((r) => ({ createdAt: r.createdAt, score: r.report.overall })),
    latest: done.at(-1)?.report.overall ?? null,
    previous: done.at(-2)?.report.overall ?? null,
    average: done.length ? average(done.map((r) => r.report.overall)) : null,
    scored: done.length,
    skills,
    suggestions: suggestions.slice(0, 5),
  };
}

/** Scored questions whose latest go is still under 60. `attempts` must be newest first. */
export function weakQuestions(
  rows: { id: string; report: Report | null }[],
  attempts: { interviewId: string; round: number; question: number; review: { score: number } }[],
) {
  return rows.flatMap((row) => (row.report?.answers ?? []).flatMap((a) => {
    if (!a.at) return [];
    const [round, question] = a.at;
    const score = attempts.find((x) => x.interviewId === row.id && x.round === round && x.question === question)?.review.score ?? a.score;
    return score < 60 ? [{ href: `/history/${row.id}/practice/${round}-${question}`, question: a.question, score }] : [];
  })).sort((a, b) => a.score - b.score).slice(0, 5);
}
