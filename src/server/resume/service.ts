import { and, desc, eq, lt, ne } from "drizzle-orm";
import { z } from "zod";
import { MAX_SKILLS, skillCategories, skillLevels } from "../../lib/skills.ts";
import { analyzeResume } from "../ai/resume.ts";
import type { Db } from "../db/index.ts";
import { resume } from "../db/schema.ts";
import { aiErrorMessage, AppError } from "../errors.ts";
import { DAILY_LIMITS, spendQuota } from "../quota.ts";
import { readUpload, removeFile, saveFile } from "../storage.ts";
import { detectType, readText, type FileType } from "./extract.ts";

export const DAILY_ANALYSES = DAILY_LIMITS.resume_analysis;

export const skillsInput = z
  .object({
    skills: z
      .array(z.object({ name: z.string().trim().min(1).max(40), category: z.enum(skillCategories), level: z.enum(skillLevels), evidence: z.string().max(300) }))
      .max(MAX_SKILLS),
  })
  .strict();

// Every query is filtered by the session's user id. Someone else's id looks like a missing one.
const mine = (userId: string, id: string) => and(eq(resume.id, id), eq(resume.userId, userId));

export async function latestResume(db: Db, userId: string) {
  const [row] = await db.select().from(resume).where(eq(resume.userId, userId)).orderBy(desc(resume.createdAt)).limit(1);
  return row ?? null;
}

/** The newest successfully analysed resume, which interviews are built from. */
export async function latestReadyResume(db: Db, userId: string) {
  const [row] = await db.select().from(resume).where(and(eq(resume.userId, userId), eq(resume.status, "ready"))).orderBy(desc(resume.createdAt)).limit(1);
  return row ?? null;
}

async function find(db: Db, userId: string, id: string) {
  const [row] = await db.select().from(resume).where(mine(userId, id));
  if (!row) throw new AppError("Resume not found.", 404);
  return row;
}

async function run(db: Db, userId: string, id: string, bytes: Uint8Array, text: string, analyze: typeof analyzeResume) {
  const row = await find(db, userId, id);
  try {
    const analysis = await analyze(text ? { text } : { pdf: bytes });
    if (!analysis.isResume) {
      await db.update(resume).set({ status: "failed", error: "That file does not look like a resume." }).where(mine(userId, id));
    } else {
      await db.update(resume).set({ status: "ready", error: null, analysis, skills: analysis.skills }).where(mine(userId, id));
      // Keep only the newest resume: older files are personal data we no longer need.
      const older = await db.delete(resume)
        .where(and(eq(resume.userId, userId), ne(resume.id, id), lt(resume.createdAt, row.createdAt))).returning({ id: resume.id });
      await Promise.all(older.map((o) => removeFile(userId, o.id)));
    }
  } catch (error) {
    console.error("Resume analysis failed:", error instanceof Error ? error.message : error);
    await db.update(resume).set({ status: "failed", error: aiErrorMessage(error, "The analysis did not finish. Your file is saved, so you can try again.") }).where(mine(userId, id));
  }
  return find(db, userId, id);
}

export async function uploadResume(db: Db, userId: string, file: { name: string; bytes: Uint8Array }, analyze = analyzeResume) {
  const type: FileType = detectType(file.name, file.bytes);
  const text = await readText(type, file.bytes);
  await spendQuota(db, userId, "resume_analysis");
  const id = crypto.randomUUID();
  await saveFile(userId, id, file.bytes);
  await db.insert(resume).values({ id, userId, fileName: file.name.slice(0, 200), fileType: type, text });
  return run(db, userId, id, file.bytes, text, analyze);
}

export async function retryResume(db: Db, userId: string, id: string, analyze = analyzeResume) {
  const row = await find(db, userId, id);
  if (row.status === "ready") return row;
  await spendQuota(db, userId, "resume_analysis");
  return run(db, userId, id, await readUpload(userId, id), row.text, analyze);
}

export async function updateSkills(db: Db, userId: string, id: string, skills: z.infer<typeof skillsInput>["skills"]) {
  const rows = await db.update(resume).set({ skills }).where(and(mine(userId, id), eq(resume.status, "ready"))).returning({ id: resume.id });
  if (!rows.length) throw new AppError("Resume not found.", 404);
}

export async function deleteResume(db: Db, userId: string, id: string) {
  const rows = await db.delete(resume).where(mine(userId, id)).returning({ id: resume.id });
  if (!rows.length) throw new AppError("Resume not found.", 404);
  await removeFile(userId, id);
}
