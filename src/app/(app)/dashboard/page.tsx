import type { Metadata } from "next";
import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { SessionList } from "@/components/session-list";
import { Badge, Card, Stat } from "@/components/ui";
import { interviewTypes } from "@/lib/interview";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { summarise } from "@/server/interview/analytics";
import { listInterviews } from "@/server/interview/service";
import { getRoles } from "@/server/profile";
import { latestReadyResume } from "@/server/resume/service";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const [roles, rows, resume] = await Promise.all([getRoles(db, user.id), listInterviews(db, user.id), latestReadyResume(db, user.id)]);
  const primary = roles[0];
  const stats = summarise(rows);
  const todo = [
    { done: !!primary, title: "Choose your target role", text: "So questions fit the job.", href: "/settings" },
    { done: !!resume, title: "Add your resume", text: "Optional: get asked about your own work.", href: "/resume" },
    { done: stats.scored > 0, title: "Finish one interview", text: "Your scores appear here.", href: "/interviews" },
  ];
  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent p-6 text-accent-fg sm:p-8">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">Hello, {user.name.split(" ")[0]}</h1>
          <p className="mt-2">{primary ? `Preparing for ${primary.role}.` : "Add a target role to get questions that fit you."}</p>
        </div>
        <Link href="/interviews" className="inline-flex min-h-12 items-center rounded-lg bg-surface px-6 font-medium text-fg hover:opacity-90">Start an interview</Link>
      </header>
      <ul aria-label="Quick start" className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(interviewTypes).map(([id, t]) => (
          <li key={id} className={id === "full" ? "max-md:col-span-2" : ""}>
            <Link href={`/interviews/setup/${id}`} className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-xs transition hover:border-accent hover:bg-accent-soft">
              <span className="text-sm font-medium">{t.title}</span>
              <span className="mt-auto pt-2 text-xs text-muted">about {t.minutes} min</span>
            </Link>
          </li>
        ))}
      </ul>
      {primary && (
        <Card title="Your target roles" className="mb-4" action={<Link href="/settings" className="text-sm text-accent underline">Edit</Link>}>
          <ul className="flex flex-wrap gap-2">{roles.map((r) => <li key={r.role}><Badge tone={r.isPrimary ? "accent" : "neutral"}>{r.role}</Badge></li>)}</ul>
          {primary.skills.length > 0 && <p className="mt-3 text-sm text-muted">{primary.skills.map((s) => s.name).join(" · ")}</p>}
        </Card>
      )}
      {stats.latest === null ? (
        <Card title="Getting started">
          <ol className="grid gap-3 md:grid-cols-3">
            {todo.map((step, i) => (
              <li key={step.title}>
                <Link href={step.href} className="flex h-full gap-3 rounded-lg border border-line p-4 transition hover:border-accent hover:bg-accent-soft">
                  <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${step.done ? "bg-accent text-accent-fg" : "bg-sunken text-muted"}`}>{step.done ? "✓" : i + 1}</span>
                  <span>
                    <span className="block text-sm font-medium">{step.title}<span className="sr-only">{step.done ? " (done)" : ""}</span></span>
                    <span className="block text-sm text-muted">{step.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Latest score" value={String(stats.latest)} note={stats.previous === null ? undefined : `${stats.latest - stats.previous >= 0 ? "Up" : "Down"} ${Math.abs(stats.latest - stats.previous)} from the one before`} />
            <Stat label="Average score" value={String(stats.average)} />
            <Stat label="Scored interviews" value={String(stats.scored)} />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Card title="Score over time"><LineChart points={stats.trend.map((t, i) => ({ x: `${formatDate(t.createdAt)} #${i + 1}`, y: t.score }))} label="Overall score per interview, out of 100" /></Card>
            <Card title="Work on next" action={<Link href="/analytics" className="text-sm text-accent underline">All skills</Link>}>
              <BarList items={stats.skills.slice(0, 3)} />
              {stats.suggestions[0] && <p className="mt-5 border-t border-line pt-4 text-sm"><strong>{stats.suggestions[0].title}.</strong> <span className="text-muted">{stats.suggestions[0].detail}</span></p>}
            </Card>
          </div>
        </>
      )}
      {rows.length > 0 && (
        <Card title="Recent interviews" className="mt-4" action={<Link href="/history" className="text-sm text-accent underline">View all</Link>}>
          <SessionList items={rows.slice(0, 3)} />
        </Card>
      )}
    </>
  );
}
