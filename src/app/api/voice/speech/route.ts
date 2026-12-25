import { z } from "zod";
import { withUser } from "@/server/api";
import { spendQuota } from "@/server/quota";
import { getVoiceProvider } from "@/server/voice/provider";

const input = z.object({ text: z.string().trim().min(1).max(600), voice: z.string().regex(/^[\w-]{1,64}$/) }).strict();

export async function POST(request: Request) {
  return withUser(async (db, userId) => {
    const provider = getVoiceProvider();
    if (!provider) return Response.json({ error: "No voice service is configured." }, { status: 503 });
    const body = input.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid speech request." }, { status: 400 });
    await spendQuota(db, userId, "speech");
    try {
      const audio = await provider.speak(body.data.text, body.data.voice);
      return new Response(audio.body, { headers: { "content-type": audio.headers.get("content-type") ?? "audio/mpeg", "cache-control": "no-store" } });
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      return Response.json({ error: "The voice service failed." }, { status: 502 });
    }
  });
}
