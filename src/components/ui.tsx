import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const variants = {
  primary: "bg-accent text-accent-fg hover:opacity-90",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-fg",
  danger: "bg-bad text-surface hover:opacity-90",
};

export const buttonClass = (variant: keyof typeof variants = "primary", extra = "") =>
  `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${extra}`;

export function Button({ variant, className, ...props }: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return <button type="button" className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({ variant, className, ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof variants }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-5 shadow-xs sm:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-xl text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "good" | "warn" }) {
  const tones = { neutral: "bg-sunken text-muted", accent: "bg-accent-soft text-accent", good: "bg-sunken text-good", warn: "bg-sunken text-warn" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export const inputClass = "min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-fg placeholder:text-muted";

export function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input className={`${inputClass} mt-1.5 font-normal`} {...props} />
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, options, ...props }: ComponentProps<"select"> & { label: string; options: string[] }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select className={`${inputClass} mt-1.5 font-normal`} {...props}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

/** Radio or checkbox group drawn as selectable cards. Native inputs keep keyboard support. */
export function Choices({ legend, name, options, defaultValue, multiple }: {
  legend: string; name: string; options: string[]; defaultValue?: string | string[]; multiple?: boolean;
}) {
  const selected = [defaultValue ?? []].flat();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3 text-sm hover:bg-sunken has-checked:border-accent has-checked:bg-accent-soft">
            <input type={multiple ? "checkbox" : "radio"} name={name} value={o} defaultChecked={selected.includes(o)} className="accent-(--accent)" />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
      <h3 className="font-display text-lg">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-4xl">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-display text-xl">
      <span aria-hidden className="flex h-5 items-end gap-0.5">
        <span className="h-2 w-1 rounded-sm bg-accent" />
        <span className="h-5 w-1 rounded-sm bg-accent" />
        <span className="h-3 w-1 rounded-sm bg-accent" />
      </span>
      InterviewOS
    </Link>
  );
}
