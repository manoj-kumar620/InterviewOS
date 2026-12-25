import { and, count, eq, gt } from "drizzle-orm";
import type { Db } from "./db/index.ts";
import { usageEvent } from "./db/schema.ts";
import { AppError } from "./errors.ts";

export const DAILY_LIMITS = { resume_analysis: 10, interview: 10, report: 20, reply: 200, speech: 600, transcription: 300, attempt: 30 } as const;

// AI calls cost money, so they are capped per user per day. Recorded first so parallel requests count.
export async function spendQuota(db: Db, userId: string, kind: keyof typeof DAILY_LIMITS) {
  await db.insert(usageEvent).values({ userId, kind });
  const [{ used }] = await db.select({ used: count() }).from(usageEvent).where(
    and(eq(usageEvent.userId, userId), eq(usageEvent.kind, kind), gt(usageEvent.createdAt, new Date(Date.now() - 86_400_000))),
  );
  if (used > DAILY_LIMITS[kind]) throw new AppError("You have reached today's limit. Please try again tomorrow.", 429);
}
