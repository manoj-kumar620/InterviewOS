import type { competencies, RoundKind } from "./interview.ts";

export type Ratings = Record<string, number>;

/** The per-question detail. Scorecards made before it existed do not have it. */
export type Detail = {
  topic: string;
  correct: string[];
  missing: string[];
  incorrect: string[];
  strong: string[];
  idealAnswer: string;
  structure: string;
  keyPoints: string[];
  related: string[];
};

export type AnswerReview = Partial<Detail> & {
  round: RoundKind;
  /** Position in the interview plan: [round, question]. */
  at?: [number, number];
  question: string;
  competency: (typeof competencies)[number];
  ratings: Ratings;
  score: number;
  feedback: string;
  improvement: string;
  quote: string;
};
export type Suggestion = { title: string; detail: string; competency: (typeof competencies)[number] };
export type Report = {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: Suggestion[];
  answers: AnswerReview[];
  competencies: { name: string; score: number }[];
  overall: number;
  answered: number;
  planned: number;
};
/** A later go at one question. The original answer and its review are never changed. */
export type AttemptReview = AnswerReview & { resolved: string[] };
