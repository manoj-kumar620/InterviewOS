import { createElevenLabs } from "./elevenlabs.ts";

export type Voice = { id: string; name: string };

/** Add another service by implementing this and returning it from getVoiceProvider. */
export type VoiceProvider = {
  voices(): Promise<Voice[]>;
  /** Audio for the text, streamed as it is generated. */
  speak(text: string, voiceId: string): Promise<Response>;
  transcribe(audio: Blob, language: string): Promise<string>;
};

export function getVoiceProvider(): VoiceProvider | null {
  // || so that a blank line in .env.local counts as unset.
  const key = process.env.ELEVENLABS_API_KEY || "";
  return key ? createElevenLabs(key) : null;
}
