import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { rolesSchema, type CareerRole } from "../lib/career.ts";
import { currentExperience, experienceLevels, interestOptions, languages } from "../lib/options.ts";
import { rememberCustom } from "./catalog.ts";
import type { Db } from "./db/index.ts";
import { profile, userRole } from "./db/schema.ts";

export const profileInput = z
  .object({
    targetRole: z.string().trim().min(1).max(100),
    experience: z.enum(experienceLevels).or(z.literal("")),
    interests: z.array(z.enum(interestOptions)).max(interestOptions.length),
    language: z.enum(languages),
    goals: z.string().trim().max(500),
    roles: rolesSchema,
  })
  .partial()
  .strict();

const empty = { targetRole: "", experience: "", interests: [] as string[], language: "English", goals: "" };

// The user id always comes from the verified session, never from the request body.
export async function getProfile(db: Db, userId: string) {
  const [row] = await db.select().from(profile).where(eq(profile.userId, userId));
  if (!row) return empty;
  const { targetRole, experience, interests, language, goals } = row;
  return { targetRole, experience: currentExperience(experience), interests, language, goals };
}

/** Saved roles, the primary one first. A target role saved before this existed counts as one. */
export async function getRoles(db: Db, userId: string): Promise<CareerRole[]> {
  const rows = await db.select().from(userRole).where(eq(userRole.userId, userId)).orderBy(desc(userRole.isPrimary), asc(userRole.id));
  if (rows.length) return rows.map(({ role, industry, skills, isPrimary }) => ({ role, industry, skills, isPrimary }));
  const { targetRole } = await getProfile(db, userId);
  return targetRole ? [{ role: targetRole, industry: "", skills: [], isPrimary: true }] : [];
}

export async function saveProfile(db: Db, userId: string, input: z.infer<typeof profileInput>) {
  const { roles, ...fields } = input;
  const values: Partial<typeof profile.$inferInsert> = { ...fields, updatedAt: new Date() };
  if (roles) {
    const unique = roles.filter((r, i) => roles.findIndex((x) => x.role.toLowerCase() === r.role.toLowerCase()) === i);
    const primary = Math.max(0, unique.findIndex((r) => r.isPrimary));
    values.targetRole = unique[primary]?.role ?? "";
    await rememberCustom(db, userId, unique);
    await db.transaction(async (tx) => {
      await tx.delete(userRole).where(eq(userRole.userId, userId));
      if (unique.length) await tx.insert(userRole).values(unique.map((r, i) => ({ ...r, userId, isPrimary: i === primary })));
    });
  }
  await db.insert(profile).values({ userId, ...values }).onConflictDoUpdate({ target: profile.userId, set: values });
  return getProfile(db, userId);
}
