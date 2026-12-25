import Link from "next/link";
import { interviewTypes, type InterviewType } from "@/lib/interview";
import { formatDate } from "@/lib/utils";

export type Session = { id: string; type: InterviewType; language: string; createdAt: Date; overallScore: number | null; tokens?: number; config?: { role: string } | null };

export function SessionList({ items }: { items: Session[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((s) => (
        <li key={s.id}>
          <Link href={s.overallScore === null ? `/room/${s.id}` : `/history/${s.id}`} className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 hover:bg-sunken">
            <span>
              <span className="block font-medium">{interviewTypes[s.type].title}{s.config?.role && <span className="font-normal text-muted"> · {s.config.role}</span>}</span>
              <span className="block text-sm text-muted">{formatDate(s.createdAt)} · {s.language}{s.tokens ? ` · ${s.tokens.toLocaleString("en-IN")} tokens` : ""}</span>
            </span>
            {s.overallScore === null
              ? <span className="text-sm text-accent">Continue</span>
              : <span className="font-display text-2xl tabular-nums"><span className="sr-only">Score </span>{s.overallScore}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
