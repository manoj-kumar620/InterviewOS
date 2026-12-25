import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, unique, uniqueIndex } from "drizzle-orm/pg-core";
import type { ChosenSkill } from "../../lib/career.ts";
import type { InterviewConfig, Plan } from "../../lib/interview.ts";
import type { AttemptReview, Report } from "../../lib/report.ts";
import type { Skill } from "../../lib/skills.ts";
import type { Analysis } from "../ai/resume.ts";

const time = (name: string) => timestamp(name, { withTimezone: true });
const stamps = () => ({ createdAt: time("created_at").notNull().defaultNow(), updatedAt: time("updated_at").notNull().defaultNow() });
const owner = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

// The first five tables follow Better Auth's core schema. Property names must not change.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  ...stamps(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: owner(),
  token: text("token").notNull().unique(),
  expiresAt: time("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  ...stamps(),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: owner(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: time("access_token_expires_at"),
  refreshTokenExpiresAt: time("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  ...stamps(),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: time("expires_at").notNull(),
  ...stamps(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const profile = pgTable("profile", {
  userId: owner().primaryKey(),
  targetRole: text("target_role").notNull().default(""),
  experience: text("experience").notNull().default(""),
  interests: text("interests").array().notNull().default([]),
  language: text("language").notNull().default("English"),
  goals: text("goals").notNull().default(""),
  updatedAt: time("updated_at").notNull().defaultNow(),
});

export const resume = pgTable("resume", {
  id: text("id").primaryKey(),
  userId: owner(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  status: text("status", { enum: ["processing", "ready", "failed"] }).notNull().default("processing"),
  error: text("error"),
  text: text("text").notNull(),
  analysis: jsonb("analysis").$type<Analysis>(),
  // The user's edited copy. analysis.skills stays as the model returned it.
  skills: jsonb("skills").$type<Skill[]>(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (t) => [index("resume_user_idx").on(t.userId, t.createdAt)]);

export const usageEvent = pgTable("usage_event", {
  id: serial("id").primaryKey(),
  userId: owner(),
  kind: text("kind").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (t) => [index("usage_user_idx").on(t.userId, t.kind, t.createdAt)]);

export const interview = pgTable("interview", {
  id: text("id").primaryKey(),
  userId: owner(),
  type: text("type", { enum: ["hr", "technical", "behavioral", "managerial", "full"] }).notNull(),
  language: text("language").notNull(),
  difficulty: text("difficulty").notNull(),
  plan: jsonb("plan").$type<Plan>().notNull(),
  status: text("status", { enum: ["active", "completed"] }).notNull().default("active"),
  // Set when the last planned question has been answered.
  finished: boolean("finished").notNull().default(false),
  // What was chosen for this interview, so later profile changes do not rewrite history.
  config: jsonb("config").$type<InterviewConfig>(),
  report: jsonb("report").$type<Report>(),
  overallScore: integer("overall_score"),
  createdAt: time("created_at").notNull().defaultNow(),
  endedAt: time("ended_at"),
}, (t) => [index("interview_user_idx").on(t.userId, t.createdAt)]);

export const turn = pgTable("turn", {
  id: serial("id").primaryKey(),
  interviewId: text("interview_id").notNull().references(() => interview.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull(),
  speaker: text("speaker", { enum: ["interviewer", "candidate"] }).notNull(),
  text: text("text").notNull(),
  round: integer("round").notNull(),
  question: integer("question").notNull(),
  followup: boolean("followup").notNull().default(false),
  // Speech recognition output before any edit. Null when the answer was typed.
  original: text("original"),
  createdAt: time("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("turn_seq_idx").on(t.interviewId, t.seq)]);

/** A later go at one question of a scored interview. The first answer stays in `turn`. */
export const attempt = pgTable("attempt", {
  id: serial("id").primaryKey(),
  interviewId: text("interview_id").notNull().references(() => interview.id, { onDelete: "cascade" }),
  round: integer("round").notNull(),
  question: integer("question").notNull(),
  answer: text("answer").notNull(),
  original: text("original"),
  review: jsonb("review").$type<AttemptReview>().notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (t) => [index("attempt_question_idx").on(t.interviewId, t.round, t.question)]);

/** Tokens the AI provider reported for one step of an interview. */
export const aiUsage = pgTable("ai_usage", {
  id: serial("id").primaryKey(),
  interviewId: text("interview_id").notNull().references(() => interview.id, { onDelete: "cascade" }),
  step: text("step", { enum: ["questions", "replies", "scoring", "practice"] }).notNull(),
  input: integer("input").notNull(),
  output: integer("output").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (t) => [index("ai_usage_interview_idx").on(t.interviewId)]);

// Shared catalogue entries have no user. An entry someone typed belongs to them alone.
export const catalogRole = pgTable("catalog_role", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
}, (t) => [unique("catalog_role_name").on(t.name, t.userId).nullsNotDistinct()]);

export const catalogSkill = pgTable("catalog_skill", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
}, (t) => [unique("catalog_skill_name").on(t.name, t.userId).nullsNotDistinct()]);

export const roleSkill = pgTable("role_skill", {
  roleId: integer("role_id").notNull().references(() => catalogRole.id, { onDelete: "cascade" }),
  skillId: integer("skill_id").notNull().references(() => catalogSkill.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.roleId, t.skillId] })]);

/** The roles a user is preparing for, with the skills chosen for each. One is primary. */
export const userRole = pgTable("user_role", {
  id: serial("id").primaryKey(),
  userId: owner(),
  role: text("role").notNull(),
  industry: text("industry").notNull().default(""),
  skills: jsonb("skills").$type<ChosenSkill[]>().notNull().default([]),
  isPrimary: boolean("is_primary").notNull().default(false),
}, (t) => [unique("user_role_name").on(t.userId, t.role)]);
