"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ThemeToggle } from "@/components/client";
import { Badge, Button, ButtonLink, inputClass, Logo } from "@/components/ui";
import { AnswerBox } from "@/components/voice/answer-box";
import { useCapture } from "@/components/voice/capture";
import { useSpeaker } from "@/components/voice/speech";
import { Waveform } from "@/components/voice/waveform";
import { interviewTypes, type RoundKind, type Turn } from "@/lib/interview";
import { readEvents, takeSentences } from "@/lib/stream";
import { formatTime } from "@/lib/utils";

type Props = { id: string; title: string; language: string; rounds: { kind: RoundKind; count: number }[]; initialTurns: Turn[]; initialFinished: boolean; voice: { speechToText: boolean; voices: { id: string; name: string }[]; problem: string } };
type Event = { delta?: string; restart?: true; done?: true; turns?: Turn[]; finished?: boolean; error?: string };

const subscribeOnline = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

export function Room({ id, title, language, rounds, initialTurns, initialFinished, voice: config }: Props) {
  const router = useRouter();
  const [turns, setTurns] = useState(initialTurns);
  const [finished, setFinished] = useState(initialFinished);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceId, setVoiceId] = useState(config.voices[0]?.id ?? "");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const voice = useSpeaker(language, voiceId);
  const current = [...turns].reverse().find((t) => t.speaker === "interviewer")!;
  const question = reply || current.text;

  // Never listen while the interviewer is talking, or it would transcribe itself.
  const listen = started && !paused && !finished && !sending && !voice.speaking;
  const capture = useCapture({ language, speechToText: config.speechToText, listen });
  const { micOn, enableMic, disableMic } = capture;

  useEffect(() => {
    if (!started || paused || finished) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [started, paused, finished]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [turns.length, reply]);

  const speak = (text: string) => {
    if (!muted) voice.say(text);
  };

  function begin(withMic: boolean) {
    setStarted(true);
    speak(current.text);
    if (withMic) void enableMic();
  }

  function togglePause() {
    if (!paused) {
      voice.cancel();
      disableMic();
    }
    setPaused(!paused);
  }

  async function send() {
    if (sending || finished) return;
    const { answer, original } = await capture.finish();
    if (!answer) return capture.setHeld(false);
    setSending(true);
    setError("");
    voice.cancel();
    let buffer = "";
    let completed = false;
    let failure = "";
    try {
      const response = await fetch(`/api/interviews/${id}/turns`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seq: current.seq, answer, original }),
      });
      if (!response.ok || !response.body) {
        failure = (await response.json().catch(() => null))?.error ?? "The server could not take your answer.";
      } else {
        let heard = "";
        await readEvents<Event>(response.body, (event) => {
          if (event.restart) {
            voice.cancel();
            buffer = heard = "";
            setReply("");
          }
          if (event.delta) {
            heard += event.delta;
            setReply(heard);
            const [sentences, rest] = takeSentences(buffer + event.delta);
            buffer = rest;
            sentences.forEach(speak);
          }
          if (event.error) failure = event.error;
          if (event.done && event.turns) {
            completed = true;
            const last = event.turns.at(-1)!;
            // Say whatever the app added after the streamed part, such as the next planned question.
            const unsaid = heard && last.text.startsWith(heard.trim()) ? buffer + last.text.slice(heard.trim().length) : last.text;
            speak(unsaid);
            setTurns(event.turns);
            setFinished(!!event.finished);
            capture.reset();
          }
        });
      }
    } catch {
      failure = "The connection dropped.";
    }
    if (!completed) {
      voice.cancel();
      setError(`${failure || "The connection dropped."} Your answer is still here, so you can send it again.`);
    }
    setReply("");
    if (!completed) capture.setHeld(true);
    setSending(false);
  }

  async function end() {
    dialog.current?.close();
    setEnding(true);
    setError("");
    voice.cancel();
    disableMic();
    const response = await fetch(`/api/interviews/${id}/report`, { method: "POST" }).catch(() => null);
    if (response?.ok) return router.push(`/history/${id}`);
    setError((await response?.json().catch(() => null))?.error ?? "Could not reach the server. Try again.");
    setEnding(false);
  }

  const status = ending ? "Preparing your scorecard" : paused ? "Paused" : voice.speaking ? "Speaking" : capture.transcribing ? "Processing your speech" : sending ? "Thinking" : capture.listening ? "Listening" : "Waiting";

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 px-4 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <div className="flex items-center gap-3">
          <Badge>{title} · {language}</Badge>
          <span role="timer" aria-label="Elapsed time" className="font-mono text-lg tabular-nums">{formatTime(seconds)}</span>
          <ThemeToggle />
        </div>
      </header>
      {!online && <p role="alert" className="rounded-lg border border-bad px-3 py-2 text-sm text-bad">You are offline. Your progress is saved; continue when the connection returns.</p>}

      <main className="grid flex-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section aria-label="Interview" className="flex min-w-0 flex-col items-center justify-between gap-6 rounded-2xl border border-line bg-surface p-6 text-center">
          <div>
            <div aria-hidden className={`mx-auto grid size-28 place-items-center rounded-full border-2 transition ${voice.speaking ? "border-accent bg-accent-soft" : "border-line"}`}>
              <div className="flex h-10 items-center gap-1.5">
                {[40, 70, 100, 70, 40].map((h, i) => (
                  <span key={i} className={`w-2 rounded-full bg-accent ${voice.speaking || sending ? "animate-pulse" : ""}`} style={{ height: `${voice.speaking ? h : 20}%`, animationDelay: `${i * 120}ms` }} />
                ))}
              </div>
            </div>
            <p role="status" className="mt-3 text-sm text-muted">AI interviewer · {status}</p>
            {config.voices.length > 0 && (
              <select aria-label="Interviewer voice" value={voiceId} onChange={(e) => { voice.cancel(); setVoiceId(e.target.value); }} className={`${inputClass} mt-2 w-auto!`}>
                {config.voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            )}
          </div>

          {!started ? (
            <div className="max-w-md">
              <h1 className="font-display text-3xl">Ready when you are</h1>
              <p className="mt-2 text-sm text-muted">Answer by voice or by typing. Take your time to think; nothing is sent until you press “Send answer”.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <Button onClick={() => begin(capture.supported)}>{capture.supported ? "Start with microphone" : "Start"}</Button>
                {capture.supported && <Button variant="secondary" onClick={() => begin(false)}>Start by typing</Button>}
              </div>
              <p className="mt-3 text-xs text-muted">
                {capture.supported
                  ? config.speechToText
                    ? "Your recordings are sent to ElevenLabs to be turned into text. InterviewOS keeps the text, not the audio."
                    : "Voice is turned into text by your browser, which may send the audio to the browser maker. InterviewOS stores only the text."
                  : "This browser cannot turn speech into text. Use Chrome or Edge for voice, or type your answers."}
              </p>
            </div>
          ) : (
            <div className="max-w-xl">
              <p className="text-sm text-muted">
                {rounds.length > 1 && `${interviewTypes[rounds[current.round].kind].title} · `}
                Question {current.question + 1} of {rounds[current.round].count}{current.followup && " · follow-up"}
              </p>
              <h1 aria-live="polite" className="mt-2 font-display text-2xl sm:text-3xl">{question}</h1>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button variant="ghost" disabled={paused || sending} onClick={voice.speaking ? voice.cancel : () => voice.say(current.text)}>{voice.speaking ? "Stop speaking" : "Repeat"}</Button>
                <Button variant="ghost" aria-pressed={muted} onClick={() => { voice.cancel(); setMuted(!muted); }}>{muted ? "Voice off" : "Voice on"}</Button>
              </div>
            </div>
          )}

          <div className="w-full">
            <Waveform stream={capture.stream} />
            <p role="alert" className="text-sm text-bad">{error || capture.error || voice.problem || config.problem}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              {started && !finished && capture.supported && (
                <Button variant={micOn ? "primary" : "secondary"} aria-pressed={micOn} disabled={paused} onClick={micOn ? disableMic : enableMic}>
                  {micOn ? "Microphone on" : "Turn on microphone"}
                </Button>
              )}
              {started && !finished && <Button variant="secondary" onClick={togglePause}>{paused ? "Resume" : "Pause"}</Button>}
              {finished
                ? <Button disabled={ending} onClick={end}>{ending ? "Scoring…" : "Get my scorecard"}</Button>
                : <Button variant="danger" disabled={ending || sending} onClick={() => dialog.current?.showModal()}>{ending ? "Scoring…" : "End interview"}</Button>}
            </div>
          </div>
        </section>

        <section aria-labelledby="transcript" className="flex min-h-72 min-w-0 flex-col rounded-2xl border border-line bg-surface p-4">
          <h2 id="transcript" className="font-display text-xl">Transcript</h2>
          <div ref={log} role="log" tabIndex={0} aria-label="Transcript" className="my-3 max-h-80 flex-1 space-y-3 overflow-y-auto">
            {(started ? turns : turns.slice(0, -1)).map((t) => (
              <div key={t.seq} className={`rounded-lg p-3 text-sm ${t.speaker === "candidate" ? "ml-6 bg-accent-soft" : "mr-6 bg-sunken"}`}>
                <p className="text-xs font-semibold text-muted">{t.speaker === "candidate" ? "You" : "Interviewer"}</p>
                <p className="break-words">{t.text}</p>
              </div>
            ))}
          </div>
          <AnswerBox capture={capture} disabled={!started || paused || finished || !online} sending={sending} speechToText={config.speechToText} onSend={send} />
        </section>
      </main>

      <p className="text-center text-xs text-muted">Scores come from the words in your answers, never from your voice or appearance.</p>
      <ButtonLink href="/history" variant="ghost" className="self-center">Leave and continue later</ButtonLink>

      <dialog ref={dialog} aria-labelledby="end-title" className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border border-line bg-surface p-6 text-fg backdrop:bg-black/50">
        <h2 id="end-title" className="font-display text-2xl">End this interview?</h2>
        <p className="mt-2 text-sm text-muted">You will be scored on the answers you have sent. An unsent answer is not included.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => dialog.current?.close()}>Keep going</Button>
          <Button variant="danger" onClick={end}>End and score</Button>
        </div>
      </dialog>
    </div>
  );
}
