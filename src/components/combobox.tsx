"use client";

import { useId, useState } from "react";
import { NAME_PATTERN } from "@/lib/career";
import { inputClass } from "./ui";

export type Option = { value: string; group?: string };
const MAX_SHOWN = 100;

/** A searchable dropdown following the ARIA combobox pattern. Options of one group must be next to each other. */
export function Combobox({ label, value, options, onChange, placeholder, allowCustom = true, hint }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void; placeholder?: string; allowCustom?: boolean; hint?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState<string | null>(null); // null while closed
  const [active, setActive] = useState(0);
  const open = query !== null;
  const typed = (query ?? "").trim();
  const wanted = typed.toLowerCase();

  const matches = options.filter((o) => !wanted || o.value.toLowerCase().includes(wanted) || o.group?.toLowerCase().includes(wanted));
  const custom = allowCustom && typed.length <= 60 && NAME_PATTERN.test(typed) && !options.some((o) => o.value.toLowerCase() === wanted);
  const shown = [...matches.slice(0, MAX_SHOWN), ...(custom ? [{ value: typed, group: "custom" }] : [])];

  const show = (next: number) => {
    setActive(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  };
  const choose = (option: Option) => {
    setQuery(null);
    onChange(option.value);
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-describedby={hint ? `${id}-hint` : undefined}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined} autoComplete="off"
        className={`${inputClass} mt-1.5`} placeholder={open && value ? value : placeholder} value={query ?? value}
        onFocus={(e) => e.currentTarget.select()}
        onClick={() => { setQuery(""); setActive(0); }}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        // Leaving the box keeps the old value; only picking an option changes it.
        onBlur={() => setQuery(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return setQuery("");
            show((active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % (shown.length || 1));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (shown[active]) choose(shown[active]);
          } else if (e.key === "Escape") setQuery(null);
        }} />
      {hint && <span id={`${id}-hint`} className="mt-1 block text-xs text-muted">{hint}</span>}
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-line-strong bg-surface py-1 shadow-lg">
          {shown.map((o, i) => (
            <li key={`${o.group}-${o.value}`} role="presentation">
              {o.group && o.group !== "custom" && o.group !== shown[i - 1]?.group && <div aria-hidden className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">{o.group}</div>}
              <div id={`${id}-${i}`} role="option" aria-selected={i === active} onClick={() => choose(o)} onMouseMove={() => setActive(i)}
                className={`flex min-h-10 cursor-pointer items-center px-3 text-sm ${i === active ? "bg-accent-soft text-accent" : ""}`}>
                {o.group === "custom" ? `Use “${o.value}”` : o.value}
              </div>
            </li>
          ))}
          {!shown.length && <li role="presentation" className="px-3 py-2 text-sm text-muted">No matches.</li>}
        </ul>
      )}
    </div>
  );
}
