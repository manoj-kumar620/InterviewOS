"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { AnswerBox } from "@/components/voice/answer-box";
import { useCapture } from "@/components/voice/capture";
import { Waveform } from "@/components/voice/waveform";

export function Practice({ id, round, question, language, speechToText }: {
  id: string; round: number; question: number; language: string; speechToText: boolean;
}) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const capture = useCapture({ language, speechToText, listen: !sending });

  async function send() {
    if (sending) return;
    const { answer, original } = await capture.finish();
    if (!answer) return capture.setHeld(false);
    setSending(true);
    setError("");
    const response = await fetch(`/api/interviews/${id}/attempts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ round, question, answer, original }),
    }).catch(() => null);
    setSending(false);
    if (!response?.ok) {
      capture.setHeld(true);
      return setError((await response?.json().catch(() => null))?.error ?? "Could not reach the server. Your answer is still here.");
    }
    capture.disableMic();
    capture.reset();
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {capture.supported && (
        <Button variant="secondary" disabled={sending} onClick={capture.micOn ? capture.disableMic : capture.enableMic}>
          {capture.micOn ? "Turn microphone off" : "Answer by voice"}
        </Button>
      )}
      {capture.micOn && <Waveform stream={capture.stream} />}
      <AnswerBox capture={capture} disabled={false} sending={sending} speechToText={speechToText} onSend={send} />
      <p role="alert" className="text-sm text-bad">{error || capture.error}</p>
    </div>
  );
}
