"use client";

// Interviewer voice (provider audio, else the browser's) and the browser's speech recognition.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; abort(): void;
  onstart: (() => void) | null; onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const recognitionClass = () => (window as unknown as SpeechWindow).SpeechRecognition ?? (window as unknown as SpeechWindow).webkitSpeechRecognition;

// ponytail: Hinglish is recognised as Indian English, which mishears Hindi words. A dedicated STT service fixes that.
const speechLang: Record<string, string> = { English: "en-IN", Hindi: "hi-IN", Hinglish: "en-IN" };

const errors: Record<string, string> = {
  "not-allowed": "Microphone access was refused. Allow it in your browser, or type your answers.",
  "audio-capture": "No microphone was found. Type your answers instead.",
  network: "Speech recognition lost its connection. Turn the microphone on again, or type.",
  "language-not-supported": "Your browser cannot recognise this language. Type your answers instead.",
};

const never = () => () => {};

export function useRecognition(language: string, onText: (text: string) => void) {
  const supported = useSyncExternalStore(never, () => !!recognitionClass(), () => true);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const active = useRef<Recognition | null>(null);
  const handler = useRef(onText);
  useEffect(() => { handler.current = onText; });

  const stop = useCallback(() => {
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
  }, []);

  const start = useCallback(() => {
    const Recognition = recognitionClass();
    if (!Recognition || active.current) return;
    const recognition = new Recognition();
    recognition.lang = speechLang[language] ?? "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => { setListening(true); setError(""); };
    recognition.onresult = (event) => {
      let partial = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) handler.current(result[0].transcript.trim());
        else partial += result[0].transcript;
      }
      setInterim(partial);
    };
    recognition.onerror = ({ error }) => {
      if (error === "no-speech" || error === "aborted") return;
      setError(errors[error] ?? "Speech recognition stopped. You can type instead.");
      active.current = null;
    };
    recognition.onend = () => {
      setInterim("");
      // Browsers end recognition after a silence; carry on while we still want to listen.
      if (active.current === recognition) {
        try { return recognition.start(); } catch { active.current = null; }
      }
      setListening(false);
    };
    active.current = recognition;
    recognition.start();
  }, [language]);

  useEffect(() => stop, [stop]);
  return { supported, listening, interim, error, start, stop };
}

export function useSpeaker(language: string, voiceId: string) {
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState("");
  const queue = useRef<{ text: string; audio: Promise<Blob | null> }[]>([]);
  const busy = useRef(false);
  const generation = useRef(0);
  const player = useRef<HTMLAudioElement | null>(null);

  const cancel = useCallback(() => {
    generation.current += 1;
    queue.current = [];
    busy.current = false;
    player.current?.pause();
    player.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  const fetchAudio = useCallback(async (text: string) => {
    if (!voiceId) return null;
    const response = await fetch("/api/voice/speech", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 600), voice: voiceId }),
    }).catch(() => null);
    if (response?.ok) return response.blob();
    setProblem("The voice service failed, so your browser's voice is being used.");
    return null;
  }, [voiceId]);

  const browserVoice = useCallback((text: string) => new Promise<void>((resolve) => {
    if (!window.speechSynthesis) return resolve();
    const lang = language === "English" ? "en-IN" : "hi-IN";
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voices = window.speechSynthesis.getVoices();
    const matching = voices.filter((v) => v.lang.replace("_", "-") === lang);
    const pool = matching.length ? matching : voices.filter((v) => v.lang.startsWith(lang.slice(0, 2)));
    const voice = pool.find((v) => /natural|neural|google/i.test(v.name)) ?? pool[0];
    if (voice) utterance.voice = voice;
    utterance.onend = utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  }), [language]);

  const play = useCallback((blob: Blob) => new Promise<boolean>((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    player.current = audio;
    const done = (ok: boolean) => { URL.revokeObjectURL(url); resolve(ok); };
    audio.onended = () => done(true);
    audio.onpause = () => done(true);
    audio.onerror = () => done(false);
    audio.play().catch(() => done(false));
  }), []);

  /** Queues a sentence. Audio for later sentences is fetched while earlier ones play. */
  const say = useCallback((text: string) => {
    if (!text.trim()) return;
    queue.current.push({ text, audio: fetchAudio(text) });
    setSpeaking(true);
    if (busy.current) return;
    busy.current = true;
    const mine = generation.current;
    void (async () => {
      while (queue.current.length && mine === generation.current) {
        const next = queue.current.shift()!;
        const audio = await next.audio;
        if (mine !== generation.current) return;
        const played = audio ? await play(audio) : false;
        if (audio && !played) setProblem("The audio could not be played. Press Repeat to hear it.");
        if (!audio) await browserVoice(next.text);
      }
      if (mine !== generation.current) return;
      busy.current = false;
      setSpeaking(false);
    })();
  }, [fetchAudio, play, browserVoice]);

  useEffect(() => cancel, [cancel]);
  return { speaking, problem, say, cancel };
}
