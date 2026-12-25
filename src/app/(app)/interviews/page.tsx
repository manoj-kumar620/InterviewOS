import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageHeader } from "@/components/ui";
import { interviewTypes } from "@/lib/interview";

export const metadata: Metadata = { title: "Practise" };

export default function Interviews() {
  return (
    <>
      <PageHeader title="Choose a round" description="Practise one round, or sit the whole interview." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {Object.entries(interviewTypes).map(([id, t]) => (
          <li key={id} className={id === "full" ? "sm:col-span-2" : ""}>
            <Link href={`/interviews/setup/${id}`} className={`block h-full rounded-xl border p-6 transition hover:border-accent hover:bg-accent-soft ${id === "full" ? "border-accent bg-surface" : "border-line bg-surface"}`}>
              <h2 className="flex flex-wrap items-center justify-between gap-2 font-display text-2xl">{t.title}<Badge>about {t.minutes} min</Badge></h2>
              <p className="mt-2 text-muted">{t.summary}</p>
              <p className="mt-4 text-sm">{t.focus.join(" · ")}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
