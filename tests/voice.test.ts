import assert from "node:assert/strict";
import { test } from "node:test";
import { createElevenLabs } from "../src/server/voice/elevenlabs.ts";

test("speech and transcription requests keep the key in a header and the words untouched", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const provider = createElevenLabs("secret", async (url, init) => {
    calls.push({ url: String(url), init: init! });
    return Response.json({ text: " um, I fix bug yesterday ", voices: [{ voice_id: "v1", name: "Asha", extra: 1 }] });
  });
  assert.deepEqual(await provider.voices(), [{ id: "v1", name: "Asha" }]);
  await provider.speak("नमस्ते", "a/b");
  assert.equal(await provider.transcribe(new Blob(["x"], { type: "audio/webm" }), "Hinglish"), "um, I fix bug yesterday");
  await provider.transcribe(new Blob(["x"]), "Hindi");

  assert.ok(calls.every((c) => (c.init.headers as Record<string, string>)["xi-api-key"] === "secret" && !c.url.includes("secret")));
  assert.match(calls[1].url, /text-to-speech\/a%2Fb\/stream/);
  assert.match(String(calls[1].init.body), /नमस्ते/);
  assert.equal((calls[2].init.body as FormData).get("language_code"), null);
  assert.equal((calls[3].init.body as FormData).get("language_code"), "hi");

  const down = createElevenLabs("secret", async () => new Response("no", { status: 401 }));
  await assert.rejects(down.voices(), /failed with 401/);
});
