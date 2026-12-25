"use client";

import { Button } from "@/components/ui";
import { useSpeaker } from "./speech";

/** Says a question again. The audio is generated on request and not stored. */
export function Replay({ text, language, voiceId }: { text: string; language: string; voiceId: string }) {
  const voice = useSpeaker(language, voiceId);
  return (
    <span className="print:hidden">
      <Button variant="secondary" onClick={() => { if (voice.speaking) voice.cancel(); else voice.say(text); }}>
        {voice.speaking ? "Stop audio" : "Play question"}
      </Button>
      {voice.problem && <span role="alert" className="ml-2 text-sm text-bad">{voice.problem}</span>}
    </span>
  );
}
