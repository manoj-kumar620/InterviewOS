"use client";

import { Button, inputClass } from "@/components/ui";
import { MAX_ANSWER_CHARS } from "@/lib/interview";
import type { useCapture } from "./capture";

/** The transcript of the answer being given: editable, with recording controls. */
export function AnswerBox({ capture, disabled, sending, speechToText, onSend }: {
  capture: ReturnType<typeof useCapture>; disabled: boolean; sending: boolean; speechToText: boolean; onSend: () => void;
}) {
  const busy = capture.transcribing || sending;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(); }}>
      <label className="text-sm font-medium" htmlFor="answer">Your answer</label>
      <textarea id="answer" rows={5} value={capture.draft} maxLength={MAX_ANSWER_CHARS} disabled={disabled || busy}
        onChange={(e) => capture.setDraft(e.target.value)} placeholder="Speak, or type here" className={`${inputClass} mt-1.5 py-2`} />
      <p role="status" className="min-h-5 text-sm text-muted italic">
        {capture.transcribing ? "Turning your speech into text…" : capture.recording ? "Recording… press Stop recording to see the text." : capture.interim}
      </p>
      {speechToText && capture.micOn && !disabled && (
        <Button variant="secondary" className="mb-2 w-full" disabled={busy} onClick={() => capture.setHeld(capture.recording)}>
          {capture.recording ? "Stop recording" : "Record more"}
        </Button>
      )}
      {capture.retry && <Button variant="secondary" className="mb-2 w-full" onClick={capture.retry}>Retry transcription</Button>}
      <Button type="submit" className="w-full" disabled={disabled || busy || (!capture.draft.trim() && !capture.recording)}>
        {sending ? "Sending…" : "Send answer"}
      </Button>
    </form>
  );
}
