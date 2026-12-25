import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { askJson, streamText } from "../src/server/ai/client.ts";
import { createGemini, GeminiError } from "../src/server/ai/gemini.ts";
import { aiErrorMessage } from "../src/server/errors.ts";

const reply = (text: string, finishReason = "STOP") => ({ candidates: [{ finishReason, content: { parts: [{ text: "thinking", thought: true }, { text }] } }] });
const schema = z.object({ n: z.number() });

test("Gemini gets the schema and the PDF, waits out a rate limit, and bad replies are rejected", async () => {
  const bodies: string[] = [], waits: number[] = [];
  const answers = [new Response('{"retryDelay": "7s"}', { status: 429 }), Response.json(reply('{"n":1}')), Response.json(reply('{"n":"x"}')), Response.json(reply('{"n":1}', "MAX_TOKENS"))];
  const client = createGemini("secret", async (url, init) => {
    assert.ok(!String(url).includes("secret"));
    bodies.push(String(init!.body));
    return answers.shift()!;
  }, async (ms) => { waits.push(ms); });
  const pdf = [{ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: "QUJD" } }];
  assert.deepEqual(await askJson(client, schema, "sys", pdf), { n: 1 });
  assert.deepEqual(waits, [8000]);
  assert.match(bodies[0], /responseJsonSchema[\s\S]*/);
  assert.match(bodies[0], /"mimeType":"application\/pdf","data":"QUJD"/);
  await assert.rejects(askJson(client, schema, "sys", "x"));
  await assert.rejects(askJson(client, schema, "sys", "x"), /MAX_TOKENS/);
});

test("a request Gemini never answers is sent again", async () => {
  let calls = 0;
  const client = createGemini("k", async () => {
    if (++calls === 1) throw new DOMException("aborted", "TimeoutError");
    return Response.json(reply('{"n":2}'));
  });
  assert.deepEqual(await askJson(client, schema, "sys", "x"), { n: 2 });
  assert.equal(calls, 2);
});

test("tokens are added up, counting a stream's running total once", async () => {
  const usage = { input: 0, output: 0 };
  const meta = (candidatesTokenCount: number) => ({ promptTokenCount: 10, candidatesTokenCount, thoughtsTokenCount: 1 });
  const replies = [
    Response.json({ ...reply('{"n":1}'), usageMetadata: meta(4) }),
    new Response([{ ...reply("a", ""), usageMetadata: meta(2) }, { ...reply("b"), usageMetadata: meta(6) }].map((c) => `data: ${JSON.stringify(c)}\n\n`).join("")),
  ];
  const client = createGemini("k", async () => replies.shift()!, undefined, usage);
  await askJson(client, schema, "sys", "x");
  for await (const _ of streamText(client, "sys", "x")) void _;
  assert.deepEqual(usage, { input: 20, output: 12 });
});

test("Gemini streams text without thoughts, and errors become safe messages", async () => {
  const sse = (...chunks: object[]) => new Response(chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join(""));
  const read = async (response: Response) => {
    let out = "";
    for await (const piece of streamText(createGemini("k", async () => response), "s", "c")) out += "text" in piece ? piece.text : "";
    return out;
  };
  assert.equal(await read(sse(reply("NEXT same\n", ""), reply("Okay."))), "NEXT same\nOkay.");
  await assert.rejects(read(sse(reply("half", ""))), /did not complete/);
  const bad = await read(new Response('{"reason":"API_KEY_INVALID"}', { status: 400 })).catch((e) => e);
  assert.ok(bad instanceof GeminiError);
  assert.match(aiErrorMessage(bad, "retry"), /not configured/);
});
