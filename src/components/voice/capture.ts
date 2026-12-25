"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_ANSWER_CHARS } from "@/lib/interview";
import { useRecognition } from "./speech";

const MAX_RECORDING_MS = 3 * 60_000;

export type Captured = { answer: string; original: string | null };

/**
 * Collects one spoken or typed answer. With a speech service the microphone is recorded and
 * transcribed on the server; otherwise the browser recognises speech as you talk.
 * `original` is the transcript exactly as recognised, before any edit.
 */
export function useCapture({ language, speechToText, listen }: { language: string; speechToText: boolean; listen: boolean }) {
  const [draft, setDraftState] = useState("");
  const [micOn, setMicOn] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [held, setHeld] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [failed, setFailed] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const draftRef = useRef("");
  const original = useRef("");
  const recorder = useRef<MediaRecorder | null>(null);
  const job = useRef<Promise<void>>(Promise.resolve());
  const version = useRef(0);
  const alive = useRef(true);

  const setDraft = useCallback((text: string) => {
    draftRef.current = text.slice(0, MAX_ANSWER_CHARS);
    setDraftState(draftRef.current);
  }, []);

  const heard = useCallback((text: string) => {
    if (!text) return;
    original.current = `${original.current} ${text}`.trim().slice(0, MAX_ANSWER_CHARS);
    setDraft(`${draftRef.current} ${text}`.trim());
  }, [setDraft]);

  const recognition = useRecognition(language, heard);
  const { start: startRecognition, stop: stopRecognition } = recognition;

  const transcribe = useCallback(async (audio: Blob) => {
    const mine = version.current;
    setTranscribing(true);
    setFailed(null);
    setError("");
    const body = new FormData();
    body.set("audio", audio, "answer.webm");
    body.set("language", language);
    const response = await fetch("/api/voice/transcribe", { method: "POST", body }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setTranscribing(false);
    // The question may have moved on while the service was working.
    if (mine !== version.current) return;
    if (!response?.ok) {
      setFailed(audio);
      return setError(result?.error ?? "Could not reach the server. Your recording is kept, so try again.");
    }
    if (result.text) heard(result.text);
    else setError("No speech was heard in that recording.");
  }, [language, heard]);

  const stopRecording = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    return job.current;
  }, []);

  const startRecording = useCallback((source: MediaStream) => {
    if (recorder.current) return;
    const next = new MediaRecorder(source);
    const chunks: Blob[] = [];
    const mine = version.current;
    const limit = setTimeout(() => next.state === "recording" && next.stop(), MAX_RECORDING_MS);
    job.current = new Promise<void>((resolve) => {
      next.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      // Also fires if the microphone is unplugged, so what was said is not lost.
      next.onstop = () => {
        clearTimeout(limit);
        if (recorder.current === next) recorder.current = null;
        setRecording(false);
        const audio = new Blob(chunks, { type: next.mimeType || "audio/webm" });
        if (mine === version.current && audio.size) void transcribe(audio).then(resolve);
        else resolve();
      };
    });
    next.onstart = () => setRecording(true);
    recorder.current = next;
    next.start(1000);
  }, [transcribe]);

  const active = micOn && listen;
  useEffect(() => {
    if (speechToText) {
      if (active && stream && !held) startRecording(stream);
      else void stopRecording();
    } else if (active) startRecognition();
    else stopRecognition();
  }, [active, stream, held, speechToText, startRecording, stopRecording, startRecognition, stopRecognition]);

  useEffect(() => {
    if (!stream) return;
    return () => {
      stream.getTracks().forEach((track) => track.stop());
      setStream((now) => (now === stream ? null : now));
    };
  }, [stream]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      setMicOn(false);
    };
  }, []);

  const enableMic = useCallback(async () => {
    try {
      const next = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) return next.getTracks().forEach((track) => track.stop());
      setStream(next);
      setMicOn(true);
      setHeld(false);
      setError("");
    } catch {
      setError("Microphone access was refused or no microphone was found. You can type your answer.");
    }
  }, []);

  /** Turns the microphone off. A recording in progress is still transcribed. */
  const disableMic = useCallback(() => {
    void stopRecording();
    setMicOn(false);
    setStream(null);
  }, [stopRecording]);

  const reset = useCallback(() => {
    version.current += 1;
    void stopRecording();
    original.current = "";
    setDraft("");
    setHeld(false);
    setFailed(null);
    setError("");
  }, [setDraft, stopRecording]);

  /** Waits for any recording to be transcribed, then returns what to send. */
  const finish = useCallback(async (): Promise<Captured> => {
    setHeld(true);
    await stopRecording();
    return { answer: draftRef.current.trim(), original: original.current || null };
  }, [stopRecording]);

  return {
    draft, setDraft, micOn, stream, recording, transcribing,
    held, setHeld, enableMic, disableMic, reset, finish,
    interim: speechToText ? "" : recognition.interim,
    listening: speechToText ? recording : recognition.listening,
    supported: speechToText || recognition.supported,
    error: error || (speechToText ? "" : recognition.error),
    retry: failed ? () => void transcribe(failed) : null,
  };
}
