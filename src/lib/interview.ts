import type { ChosenSkill } from "./career.ts";

export const roundKinds = ["hr", "technical", "behavioral", "managerial"] as const;
export type RoundKind = (typeof roundKinds)[number];
export type InterviewType = RoundKind | "full";

export const interviewTypes: Record<InterviewType, { title: string; summary: string; minutes: number; focus: string[] }> = {
  hr: { title: "HR round", summary: "Motivation, background, salary expectations and fit.", minutes: 15, focus: ["Introduction", "Career goals", "Company fit", "Salary discussion"] },
  technical: { title: "Technical round", summary: "Concepts and scenarios for your role and selected skills.", minutes: 20, focus: ["Fundamentals", "Projects", "System design", "Problem solving"] },
  behavioral: { title: "Behavioral round", summary: "Past situations: conflict, failure, ownership and teamwork.", minutes: 15, focus: ["Conflict", "Ownership", "Failure", "Teamwork"] },
  managerial: { title: "Managerial round", summary: "Prioritisation, stakeholders, mentoring and judgement.", minutes: 15, focus: ["Prioritisation", "Stakeholders", "Mentoring", "Estimation"] },
  full: { title: "Full mock interview", summary: "All four rounds in order, with one combined report.", minutes: 40, focus: ["HR", "Technical", "Behavioral", "Managerial"] },
};

// Interviews made before these names keep what they were saved with.
export const difficulties = ["Beginner", "Intermediate", "Advanced"] as const;
export const durations = [10, 20, 30, 45, 60] as const;
export const personalities = ["Friendly", "Professional", "Strict"] as const;

export type InterviewConfig = {
  industry: string; role: string; skills: ChosenSkill[]; experience: string; minutes: number;
  personality: (typeof personalities)[number]; useResume: boolean; resumeSummary: string;
};

/** About three minutes a question, shared between the rounds. */
export const questionsPerRound = (minutes: number, rounds: number) => Math.max(1, Math.round(Math.round(minutes / 3) / rounds));
export const shifts = ["easier", "same", "harder"] as const;
export type Shift = (typeof shifts)[number];

export const competencies = ["Communication", "Technical depth", "Problem solving", "Ownership", "Teamwork", "Leadership", "Motivation and fit"] as const;

/** Every answer is rated 1 to 5 on these; the app, not the model, turns the ratings into scores. Weights add to 100. */
const factual = [
  { key: "accuracy", label: "Technical accuracy", weight: 30 },
  { key: "understanding", label: "Conceptual understanding", weight: 20 },
  { key: "relevance", label: "Answers the question", weight: 15 },
  { key: "completeness", label: "Completeness", weight: 20 },
  { key: "examples", label: "Correct examples", weight: 5 },
  { key: "structure", label: "Structure", weight: 10 },
] as const;

// HR, behavioral and managerial answers have no single right answer.
const subjective = [
  { key: "relevance", label: "Answers the question", weight: 20 },
  { key: "clarity", label: "Clarity and communication", weight: 15 },
  { key: "professionalism", label: "Professionalism", weight: 10 },
  { key: "structure", label: "Structure", weight: 15 },
  { key: "specificity", label: "Specificity", weight: 15 },
  { key: "reasoning", label: "Behavioral reasoning", weight: 15 },
  { key: "examples", label: "Quality of examples", weight: 10 },
] as const;

export const criteriaFor = (kind: RoundKind) => (kind === "technical" ? factual : subjective);

/** Labels for any stored rating, including scorecards made with the earlier rubric. */
export const criterionLabels: Record<string, string> = Object.fromEntries(
  [{ key: "depth", label: "Depth and specifics" }, ...factual, ...subjective].map((c) => [c.key, c.label]),
);

export const MAX_FOLLOWUPS = 2;
export const MAX_ANSWER_CHARS = 4000;

export type Question = { competency: (typeof competencies)[number]; easier: string; text: string; harder: string };
export type Plan = { rounds: { kind: RoundKind; questions: Question[] }[] };
export type Turn = { seq: number; speaker: "interviewer" | "candidate"; text: string; round: number; question: number; followup: boolean; original?: string | null };
