// Placeholders that exist only to match a signature or drain a stream are fine in tests.
/* eslint-disable @typescript-eslint/no-unused-vars */
import Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { answerScore } from "../src/lib/scoring.ts";
import { evaluate, type Evaluation, type EvaluationRequest } from "../src/server/ai/evaluate.ts";
import { createLocalDb, type Db } from "../src/server/db/index.ts";
import { user } from "../src/server/db/schema.ts";
import { summarise } from "../src/server/interview/analytics.ts";
import { createReport, reportMarkdown } from "../src/server/interview/report.ts";
import { createAttempt, scoredQuestion } from "../src/server/interview/attempt.ts";
import { sessionMetrics } from "../src/lib/scoring.ts";
import { answerTurn, createInterview, findInterview } from "../src/server/interview/service.ts";
import { saveProfile } from "../src/server/profile.ts";

const ratings = { relevance: 5, clarity: 1, professionalism: 3, structure: 3, specificity: 3, reasoning: 3, examples: 3 };
const all = (n: number) => Object.fromEntries(Object.keys(ratings).map((k) => [k, n]));
const detail = { topic: "Debugging", correct: ["Found it"], missing: ["No numbers", "No outcome"], incorrect: [], strong: [], idealAnswer: "I [did X].", structure: "Situation, action, result", keyPoints: [], related: [], resolved: [] as string[] };
const assess = async (request: EvaluationRequest): Promise<Evaluation> => ({
  summary: "Clear but thin.", strengths: ["Honest"], weaknesses: ["Few specifics"],
  suggestions: [{ title: "Add numbers", detail: "Quantify results.", competency: "Communication" }],
  answers: request.items.map((i) => ({ ...detail, id: i.id, ratings, feedback: "ok", improvement: "more", quote: i.id === 0 ? "I fixed the bug" : "something never said" })),
});

let db: Db;
before(async () => {
  db = await createLocalDb();
  for (const id of ["a", "b"]) await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
  await saveProfile(db, "a", { targetRole: "Developer" });
});

const start = () => createInterview(db, "a", { type: "hr", language: "English", difficulty: "Intermediate", focus: [] },
  async () => ({ rounds: [{ kind: "hr", questions: ["One?", "Two?"].map((text) => ({ competency: "Communication" as const, text, easier: text, harder: text })) }] }));
const reply = (control: string) => async function* () { yield { text: control }; };
const send = async (id: string, seq: number, answer: string, control: string) => { for await (const _ of answerTurn(db, "a", id, { seq, answer }, reply(control))); };

test("scores are fixed arithmetic on the ratings", () => {
  assert.equal(answerScore(all(5), "hr"), 100);
  assert.equal(answerScore(all(1), "hr"), 0);
  assert.equal(answerScore(ratings, "hr"), 53);
  assert.equal(answerScore({ ...all(99), relevance: -3 }, "hr"), 80);
  assert.equal(answerScore({ accuracy: 5, understanding: 5, relevance: 5, completeness: 1, examples: 5, structure: 5 }, "technical"), 80);
});

test("nothing is scored without answers, and a failed or partial evaluation stores nothing", async () => {
  const id = await start();
  await assert.rejects(createReport(db, "a", id, assess), /at least one question/);
  await send(id, 0, "I fixed the bug", "FOLLOWUP\nHow?");
  await assert.rejects(createReport(db, "a", id, async () => { throw new Error("down"); }), /answers are saved/);
  await assert.rejects(createReport(db, "a", id, async (r) => ({ ...(await assess(r)), answers: [] })), /incomplete/);
  await assert.rejects(createReport(db, "b", id, assess), /not found/);
  const row = await findInterview(db, "a", id);
  assert.deepEqual([row.report, row.status, row.overallScore], [null, "active", null]);
});

test("the report covers answered questions, drops invented quotes and is created once", async () => {
  const id = await start();
  await send(id, 0, "I fixed the bug", "FOLLOWUP\nHow?");
  await send(id, 2, "With a test.", "NEXT same\nOk.");
  await send(id, 4, "I want to grow.", "NEXT same\nThanks.");
  let seen!: EvaluationRequest;
  const report = await createReport(db, "a", id, async (r) => { seen = r; return assess(r); });
  assert.deepEqual(seen.items.map((i) => i.exchange.length), [4, 2]);
  assert.ok(seen.items.every((i) => i.exchange.at(-1)!.speaker === "candidate"));
  assert.deepEqual([report.overall, report.answered, report.planned], [53, 2, 2]);
  assert.deepEqual(report.answers.map((a) => a.quote), ["I fixed the bug", ""]);
  const again = await createReport(db, "a", id, async () => { throw new Error("must not run"); });
  assert.equal(again.overall, 53);

  const row = await findInterview(db, "a", id);
  assert.match(reportMarkdown({ ...row, report: row.report! }), /Overall score: 53\/100[\s\S]*Behavioral reasoning 3\/5[\s\S]*No numbers/);
});

test("a reattempt is scored separately and never changes the first answer", async () => {
  const id = await start();
  await send(id, 0, "I fixed the bug", "NEXT same\nOk.");
  const report = await createReport(db, "a", id, assess);
  const metrics = sessionMetrics(report);
  assert.deepEqual([metrics.counts["Partly correct"], metrics.technical, metrics.strongest.length, metrics.weakest.length], [1, null, 1, 0]);

  const grade = async () => ({ ...detail, ratings: all(4), feedback: "better", improvement: "", quote: "", resolved: ["No numbers", "never listed"] });
  const body = { round: 0, question: 0, answer: "I fixed it and cut errors by half.", original: "i fixed it" };
  await assert.rejects(createAttempt(db, "b", id, body, grade), /not found/);
  await assert.rejects(createAttempt(db, "a", id, { ...body, question: 1 }, grade), /not been scored/);
  await assert.rejects(createAttempt(db, "a", id, body, async () => { throw new Error("down"); }), /not scored/);
  const review = await createAttempt(db, "a", id, body, grade);
  assert.deepEqual([review.score, review.resolved], [75, ["No numbers"]]);

  let missed: string[] = [];
  await createAttempt(db, "a", id, body, async (...args: unknown[]) => { missed = args[2] as string[]; return grade(); });
  assert.deepEqual(missed, ["No outcome"]);
  const saved = await scoredQuestion(db, "a", id, 0, 0);
  assert.deepEqual([saved.attempts.length, saved.first.score, saved.row.overallScore], [2, 53, 53]);
});

test("analytics come only from scored interviews, oldest first", () => {
  const row = (day: number, score: number) => ({
    createdAt: new Date(2026, 0, day), endedAt: null, overallScore: score,
    report: { overall: score, competencies: [{ name: "Communication", score }], suggestions: [{ title: "Add numbers", detail: "", competency: "Communication" as const }] } as never,
  });
  const result = summarise([row(3, 80), row(1, 60), { createdAt: new Date(2026, 0, 4), endedAt: null, overallScore: null, report: null }]);
  assert.deepEqual(result.trend.map((t) => t.score), [60, 80]);
  assert.deepEqual([result.latest, result.previous, result.average, result.scored], [80, 60, 70, 2]);
  assert.deepEqual(result.skills, [{ name: "Communication", score: 80, change: 20 }]);
  assert.equal(result.suggestions.length, 1);
  assert.equal(summarise([]).latest, null);
});

test("each question is graded in its own request, and a refusal is rejected", async () => {
  const bodies: string[] = [];
  const client = (stop: string) => new Anthropic({ apiKey: "test", maxRetries: 0, fetch: async (_u, init) => {
    const body = String(init!.body);
    bodies.push(body);
    const overview = body.includes("You summarise");
    const answer = overview ? { summary: "Clear but thin.", strengths: [], weaknesses: [], suggestions: [] } : { ...detail, ratings: { ...all(3), accuracy: 3, understanding: 3, completeness: 3 }, feedback: "ok", improvement: "more", quote: "" };
    return Response.json({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: stop, content: stop === "refusal" ? [] : [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 1, output_tokens: 1 } });
  } });
  const item = { id: 0, round: "technical" as const, competency: "Technical depth", question: "Why?", exchange: [] };
  const request = { language: "English", targetRole: "Dev", difficulty: "Advanced", items: [item, { ...item, id: 1 }] };
  const result = await evaluate(request, client("end_turn"));
  assert.deepEqual([result.summary, result.answers.map((a) => a.id)], ["Clear but thin.", [0, 1]]);
  assert.equal(bodies.length, 3);
  assert.match(bodies[0], /json_schema/);
  assert.match(bodies[0], /accuracy/);
  assert.match(bodies[0], /Never judge accent/);
  await assert.rejects(evaluate(request, client("refusal")), /No usable reply/);
});
