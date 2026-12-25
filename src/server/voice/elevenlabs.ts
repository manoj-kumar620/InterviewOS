import type { VoiceProvider } from "./provider.ts";

// Hinglish is left to automatic detection, so neither language is forced on the other.
const languageCodes: Record<string, string> = { English: "en", Hindi: "hi" };

export function createElevenLabs(apiKey: string, send: typeof fetch = fetch): VoiceProvider {
  const base = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";

  async function call(path: string, init: RequestInit = {}) {
    const response = await send(`${base}${path}`, { ...init, headers: { "xi-api-key": apiKey, ...init.headers }, signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`ElevenLabs ${path.split("?")[0]} failed with ${response.status}`);
    return response;
  }

  return {
    async voices() {
      const data = (await (await call("/v2/voices?page_size=30")).json()) as { voices: { voice_id: string; name: string }[] };
      return data.voices.map((v) => ({ id: v.voice_id, name: v.name }));
    },
    speak(text, voiceId) {
      return call(`/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_TTS_MODEL || "eleven_flash_v2_5" }),
      });
    },
    async transcribe(audio, language) {
      const form = new FormData();
      form.set("model_id", process.env.ELEVENLABS_STT_MODEL || "scribe_v2");
      form.set("file", audio, "answer.webm");
      if (languageCodes[language]) form.set("language_code", languageCodes[language]);
      // Keep the words as spoken: no sound labels added.
      form.set("tag_audio_events", "false");
      return ((await (await call("/v1/speech-to-text", { method: "POST", body: form })).json()) as { text: string }).text.trim();
    },
  };
}
