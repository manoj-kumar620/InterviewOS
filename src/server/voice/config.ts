import { getVoiceProvider, type Voice } from "./provider.ts";

/** What the browser needs to know. `voices` is empty when the browser's own voice is used. */
export async function voiceConfig(): Promise<{ speechToText: boolean; voices: Voice[]; problem: string }> {
  const provider = getVoiceProvider();
  if (!provider) return { speechToText: false, voices: [], problem: "" };
  try {
    return { speechToText: true, voices: await provider.voices(), problem: "" };
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return { speechToText: true, voices: [], problem: "The voice service could not be reached, so your browser's voice is used." };
  }
}
