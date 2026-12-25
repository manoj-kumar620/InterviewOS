import { eq, sql } from "drizzle-orm";
import type { Usage } from "../ai/usage.ts";
import type { Db } from "../db/index.ts";
import { aiUsage, interview } from "../db/schema.ts";

export type Step = (typeof aiUsage.$inferInsert)["step"];

export async function saveUsage(db: Db, interviewId: string, step: Step, { input, output }: Usage) {
  if (!input && !output) return;
  // A lost count must never fail the interview.
  await db.insert(aiUsage).values({ interviewId, step, input, output }).catch((error) => console.error("Token usage not saved:", error.message));
}

const sums = { input: sql<number>`sum(${aiUsage.input})`.mapWith(Number), output: sql<number>`sum(${aiUsage.output})`.mapWith(Number) };

/** Totals per step. The caller checks that the interview belongs to the user. */
export const usageByStep = (db: Db, interviewId: string) =>
  db.select({ step: aiUsage.step, ...sums }).from(aiUsage).where(eq(aiUsage.interviewId, interviewId)).groupBy(aiUsage.step);

/** Total tokens of each of this user's interviews. */
export async function usageTotals(db: Db, userId: string) {
  const rows = await db.select({ id: aiUsage.interviewId, ...sums }).from(aiUsage)
    .innerJoin(interview, eq(aiUsage.interviewId, interview.id)).where(eq(interview.userId, userId)).groupBy(aiUsage.interviewId);
  return new Map(rows.map((r) => [r.id, r.input + r.output]));
}
