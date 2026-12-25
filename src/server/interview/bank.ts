import { and, asc, eq } from "drizzle-orm";
import type { InterviewConfig, Plan, Question, RoundKind } from "../../lib/interview.ts";
import type { Db } from "../db/index.ts";
import { interview } from "../db/schema.ts";

type Wanted = { rounds: RoundKind[]; language: string; difficulty: string; config: InterviewConfig };

/**
 * Questions this user was already asked that fit these settings, least recently used first.
 * They are the plans stored with past interviews, so deleting an interview also forgets its questions.
 */
export async function savedQuestions(db: Db, userId: string, { rounds, language, difficulty, config }: Wanted) {
  const past = await db.select({ plan: interview.plan, config: interview.config }).from(interview)
    .where(and(eq(interview.userId, userId), eq(interview.language, language), eq(interview.difficulty, difficulty)))
    .orderBy(asc(interview.createdAt));
  const skills = new Set(config.skills.map((s) => s.name));
  const fits = past.filter((p) => p.config
    && p.config.role.toLowerCase() === config.role.toLowerCase()
    && p.config.experience === config.experience
    // Nothing about a skill that is not selected now, or about a resume that is switched off.
    && p.config.skills.every((s) => skills.has(s.name)) && (p.config.skills.length > 0) === (skills.size > 0)
    && (config.useResume || !p.config.useResume));

  return rounds.map((kind) => {
    const byText = new Map<string, Question>();
    for (const round of fits.flatMap((p) => p.plan.rounds).filter((r) => r.kind === kind)) {
      for (const question of round.questions) {
        byText.delete(question.text); // re-inserting moves it to the recently used end
        byText.set(question.text, question);
      }
    }
    return { kind, questions: [...byText.values()] };
  });
}

/** A plan from saved questions, or null when some round has fewer than `needed`. */
export function planFrom(saved: Plan["rounds"], needed: number): Plan | null {
  return saved.every((r) => r.questions.length >= needed) ? { rounds: saved.map((r) => ({ kind: r.kind, questions: r.questions.slice(0, needed) })) } : null;
}
