// Placeholders that exist only to match a signature or drain a stream are fine in tests.
/* eslint-disable @typescript-eslint/no-unused-vars */
import Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { GeminiError } from "../src/server/ai/gemini.ts";
import { generatePlan, streamReply, type PlanRequest, type ReplyRequest } from "../src/server/ai/interviewer.ts";
import { createLocalDb, type Db } from "../src/server/db/index.ts";
import { usageEvent, user } from "../src/server/db/schema.ts";
import { answerTurn, createInterview, deleteInterview, findInterview, listInterviews, turnsOf, type AnswerEvent } from "../src/server/interview/service.ts";
import { saveUsage, usageByStep, usageTotals } from "../src/server/interview/usage.ts";
import { saveProfile } from "../src/server/profile.ts";

const q = (n: string) => ({ competency: "Communication" as const, easier: `${n} easier?`, text: `${n}?`, harder: `${n} harder?` });
const plan = async (r: PlanRequest) => ({ rounds: r.rounds.map((kind) => ({ kind, questions: Array.from({ length: r.questionsPerRound }, (_, i) => q(`${kind}${i + 1}`)) })) });
const says = (...chunks: string[]) => async function* (_request: ReplyRequest) { for (const text of chunks) yield { text }; };
const input = { type: "hr" as const, language: "English" as const, difficulty: "Intermediate" as const, focus: [] };

let db: Db;
before(async () => {
  db = await createLocalDb();
  for (const id of ["a", "b", "c"]) await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
  await saveProfile(db, "a", { targetRole: "Frontend Developer" });
});

const answer = async (userId: string, id: string, seq: number, reply: ReturnType<typeof says>, text = "I did the work.") => {
  const events: AnswerEvent[] = [];
  for await (const e of answerTurn(db, userId, id, { seq, answer: text }, reply)) events.push(e);
  const last = events.at(-1)!;
  return { events, spoken: events.map((e) => ("delta" in e ? e.delta : "")).join(""), last, turns: "done" in last ? last.turns : [], finished: "done" in last && last.finished };
};

test("an interview needs something to base questions on, and invents nothing if planning fails", async () => {
  await assert.rejects(createInterview(db, "b", input, plan), /resume or add a target role/);
  await assert.rejects(createInterview(db, "a", input, async () => { throw new Error("down"); }), /could not be prepared/);
  assert.equal((await listInterviews(db, "a")).length, 0);
});

test("follow-ups are streamed without the control line and limited to two", async () => {
  const id = await createInterview(db, "a", input, plan);
  assert.match((await turnsOf(db, "a", id))[0].text, /hr1\?$/);
  const first = await answer("a", id, 0, says("FOLL", "OWUP\nWhich ", "work?"));
  assert.equal(first.spoken, "Which work?");
  assert.deepEqual([first.turns.length, first.turns[2].followup, first.turns[2].question], [3, true, 0]);
  await answer("a", id, 2, says("FOLLOWUP\nAnd then?"));
  const third = await answer("a", id, 4, says("FOLLOWUP\nA third one?"));
  assert.equal(third.spoken, "");
  assert.equal(third.turns.at(-1)!.text, "hr2?");
});

test("a control word on the same line as the sentence still counts", async () => {
  const id = await createInterview(db, "a", input, plan);
  const first = await answer("a", id, 0, says("FOLLOWUP", ": ", "Which work?"));
  assert.deepEqual([first.spoken, first.turns[2].followup], ["Which work?", true]);
  assert.equal((await answer("a", id, 2, says("NEXT ", "harder Understood."))).turns.at(-1)!.text, "Understood. hr2 harder?");
});

test("difficulty follows the answer, and the last question ends the interview", async () => {
  const id = await createInterview(db, "a", input, plan);
  assert.equal((await answer("a", id, 0, says("NEXT harder\nUnderstood."))).turns.at(-1)!.text, "Understood. hr2 harder?");
  assert.equal((await answer("a", id, 2, says("NEXT easier\nOkay."))).turns.at(-1)!.text, "Okay. hr3 easier?");
  assert.equal((await answer("a", id, 4, says("nonsense without a control line"))).turns.at(-1)!.text, "hr4?");
  const last = await answer("a", id, 6, says("NEXT same\nThanks."));
  assert.equal(last.finished, true);
  assert.match(last.turns.at(-1)!.text, /last question/);
  await assert.rejects(answer("a", id, 8, says("NEXT same\nx")), /has ended/);
});

test("a failed reply saves nothing, and a repeated request does not duplicate turns", async () => {
  const id = await createInterview(db, "a", input, plan);
  const failing = async function* (): AsyncGenerator<{ text: string }> { yield { text: "NEXT same\nOk" }; throw new Error("socket closed"); };
  const failed = await answer("a", id, 0, failing as ReturnType<typeof says>);
  assert.ok("error" in failed.last);
  assert.equal((await turnsOf(db, "a", id)).length, 1);
  await answer("a", id, 0, says("NEXT same\nOk."));
  const repeat = await answer("a", id, 0, says("FOLLOWUP\nDifferent?"));
  assert.equal(repeat.turns.length, 3);
  assert.equal(repeat.spoken, "");
});

test("the full interview moves through all four rounds", async () => {
  const id = await createInterview(db, "a", { ...input, type: "full" }, plan);
  assert.deepEqual((await findInterview(db, "a", id)).plan.rounds.map((r) => r.kind), ["hr", "technical", "behavioral", "managerial"]);
  await answer("a", id, 0, says("NEXT same\n"));
  assert.match((await answer("a", id, 2, says("NEXT same\nGood."))).turns.at(-1)!.text, /technical round\. technical1\?/);
});

test("token usage is totalled per interview and only for its owner", async () => {
  const [{ id }] = await listInterviews(db, "a");
  await saveUsage(db, id, "replies", { input: 5, output: 2 });
  await saveUsage(db, id, "replies", { input: 1, output: 1 });
  await saveUsage(db, id, "scoring", { input: 0, output: 0 });
  assert.deepEqual(await usageByStep(db, id), [{ step: "replies", input: 6, output: 3 }]);
  assert.equal((await usageTotals(db, "a")).get(id), 9);
  assert.equal((await usageTotals(db, "c")).size, 0);
});

test("with the token limit used up, the interview carries on without a follow-up", async () => {
  const id = await createInterview(db, "a", input, plan);
  const limited = async function* (): AsyncGenerator<{ text: string }> { throw new GeminiError(429, "quota"); };
  const result = await answer("a", id, 0, limited as ReturnType<typeof says>);
  assert.deepEqual([result.turns.length, result.turns[2].followup, result.turns[2].question], [3, false, 1]);
});

test("another user cannot read, answer or delete an interview", async () => {
  const [{ id }] = await listInterviews(db, "a");
  await assert.rejects(turnsOf(db, "c", id), /not found/);
  await assert.rejects(answer("c", id, 0, says("NEXT same\nx")), /not found/);
  await assert.rejects(deleteInterview(db, "c", id), /not found/);
  await deleteInterview(db, "a", id);
  await assert.rejects(findInterview(db, "a", id), /not found/);
});

const sse = (events: object[]) => new Response(events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
const streaming = (stop_reason: string) => new Anthropic({
  apiKey: "test", maxRetries: 0,
  fetch: async () => sse([
    { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "NEXT same\nOk." } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason }, usage: { output_tokens: 3 } },
    { type: "message_stop" },
  ]),
});

test("the reply stream is read from the API, and an incomplete reply is an error", async () => {
  const request = { language: "English", question: "Why?", followupsLeft: 2, turns: [] };
  let text = "";
  for await (const part of streamReply(request, streaming("end_turn"))) if ("text" in part) text += part.text;
  assert.equal(text, "NEXT same\nOk.");
  await assert.rejects(async () => { for await (const _ of streamReply(request, streaming("refusal"))); }, /did not complete/);
});

test("a plan with missing questions is rejected", async () => {
  const client = new Anthropic({ apiKey: "test", maxRetries: 0, fetch: async () => Response.json({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", content: [{ type: "text", text: '{"rounds":[]}' }], usage: { input_tokens: 1, output_tokens: 1 } }) });
  await assert.rejects(generatePlan({ rounds: ["hr"], questionsPerRound: 4, language: "English", difficulty: "Intermediate", focus: [], targetRole: "x", experience: "", interests: [], resume: null }, client), /missing questions/);
});

test("replies are capped per day, including ones that fail", async () => {
  const id = await createInterview(db, "a", input, plan);
  await db.insert(usageEvent).values(Array.from({ length: 200 }, () => ({ userId: "a", kind: "reply" })));
  await assert.rejects(answer("a", id, 0, says("NEXT same\nx")), /limit/);
});
