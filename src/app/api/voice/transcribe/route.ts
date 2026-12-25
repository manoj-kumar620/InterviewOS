import { languages } from "@/lib/options";
import { withUser } from "@/server/api";
import { spendQuota } from "@/server/quota";
import { getVoiceProvider } from "@/server/voice/provider";

const MAX_BYTES = 10 * 1024 * 1024;

/** The recording is passed to the speech service and not stored. */
export async function POST(request: Request) {
  return withUser(async (db, userId) => {
    const provider = getVoiceProvider();
    if (!provider) return Response.json({ error: "No speech service is configured." }, { status: 503 });
    const length = Number(request.headers.get("content-length"));
    if (!length || length > MAX_BYTES + 64 * 1024) return Response.json({ error: "That recording is too long." }, { status: 413 });
    const form = await request.formData().catch(() => null);
    const audio = form?.get("audio");
    const language = String(form?.get("language"));
    if (!(audio instanceof Blob) || !audio.size || !audio.type.startsWith("audio/") || !(languages as readonly string[]).includes(language)) {
      return Response.json({ error: "Invalid recording." }, { status: 400 });
    }
    await spendQuota(db, userId, "transcription");
    try {
      return Response.json({ text: await provider.transcribe(audio, language) });
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      return Response.json({ error: "Transcription failed. Your recording is kept, so try again." }, { status: 502 });
    }
  });
}
