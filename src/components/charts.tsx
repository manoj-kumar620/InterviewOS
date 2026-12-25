"use client";

import { useState } from "react";

/** Single-series trend. Hover or focus a point for its value; the table is the non-visual view. */
export function LineChart({ points, label }: { points: { x: string; y: number }[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  if (!points.length) return <p className="text-sm text-muted">No scores yet.</p>;
  const px = (i: number) => (points.length === 1 ? 50 : 4 + (i * 92) / (points.length - 1));
  const shown = active ?? points.length - 1;
  return (
    <figure>
      <div className="flex gap-2 text-xs text-muted">
        <div aria-hidden className="flex h-48 flex-col justify-between text-right">
          <span>100</span><span>50</span><span>0</span>
        </div>
        <div className="relative h-48 flex-1">
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible">
            {[0, 50, 100].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
            <polyline fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
              points={points.map((p, i) => `${px(i)},${100 - p.y}`).join(" ")} />
          </svg>
          {points.map((p, i) => (
            <button key={p.x} type="button" aria-label={`${p.x}: ${p.y} out of 100`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onMouseLeave={() => setActive(null)} onBlur={() => setActive(null)}
              className="absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
              style={{ left: `${px(i)}%`, top: `${100 - p.y}%` }}>
              <span className={`rounded-full bg-accent ring-2 ring-surface ${shown === i ? "size-3" : "size-2"}`} />
            </button>
          ))}
          <span aria-hidden className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-line bg-surface px-2 py-1 text-fg"
            style={{ left: `clamp(3rem, ${px(shown)}%, calc(100% - 3rem))`, top: `calc(${100 - points[shown].y}% - 12px)` }}>
            {points[shown].x} · <strong>{points[shown].y}</strong>
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-muted">{label}</figcaption>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">View as table</summary>
        <table className="mt-2 w-full max-w-xs text-left">
          <thead><tr><th scope="col">Date</th><th scope="col">Score</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.x}><td>{p.x}</td><td>{p.y}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Labelled horizontal bars; every value is printed, so no tooltip is needed. */
export function BarList({ items }: { items: { name: string; score: number }[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name}>
          <div className="flex justify-between gap-4 text-sm">
            <span>{item.name}</span>
            <span className="tabular-nums text-muted">{item.score}</span>
          </div>
          <div aria-hidden className="mt-1 h-2 rounded bg-sunken">
            <div className="h-full rounded-r bg-accent" style={{ width: `${item.score}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
