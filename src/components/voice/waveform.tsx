"use client";

import { useEffect, useRef } from "react";

const BARS = 48;

/** Live level of the microphone stream. Audio is analysed in the browser and goes nowhere. */
export function Waveform({ stream }: { stream: MediaStream | null }) {
  const bars = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stream) return;
    const elements = Array.from(bars.current!.children) as HTMLElement[];
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 256;
    audio.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(data);
      elements.forEach((el, i) => (el.style.height = `${Math.max(6, (data[i] / 255) * 100)}%`));
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      void audio.close();
      elements.forEach((el) => (el.style.height = "6%"));
    };
  }, [stream]);

  return (
    <div ref={bars} aria-hidden className="flex h-16 w-full items-center justify-center gap-0.5 sm:gap-1">
      {Array.from({ length: BARS }, (_, i) => <span key={i} className={`w-1 rounded-full ${stream ? "bg-accent" : "bg-line-strong"}`} style={{ height: "6%" }} />)}
    </div>
  );
}
