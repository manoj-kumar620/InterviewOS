import type { Metadata } from "next";
import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { summarise, weakQuestions } from "@/server/interview/analytics";
import { attemptsOf } from "@/server/interview/attempt";
import { listInterviews } from "@/server/interview/service";

export const metadata: Metadata = { title: "Analytics" };

export default async function Analytics() {
  const user = await requireUser();
  const db = await getDb();
  const rows = await listInterviews(db, user.id);
  const stats = summarise(rows);
  const weak = weakQuestions(rows, await attemptsOf(db, user.id));
  return (
    <>
      <PageHeader title="Performance" description="How your scores are moving, and what to practise." />
      {stats.latest === null ? (
        <EmptyState title="Nothing to chart yet" action={<ButtonLink href="/interviews">Start an interview</ButtonLink>}>
          Charts appear after your first scorecard.
        </EmptyState>
      ) : (
        <>
          <Card title="Overall score"><LineChart points={stats.trend.map((t, i) => ({ x: `${formatDate(t.createdAt)} #${i + 1}`, y: t.score }))} label="Overall score per interview, out of 100" /></Card>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Skills, most recent score">
              <BarList items={stats.skills} />
              <ul className="mt-4 border-t border-line pt-3 text-sm text-muted">
                {stats.skills.map((s) => (
                  <li key={s.name}>{s.name}: {s.change === null ? "first measurement" : s.change === 0 ? "no change" : `${s.change > 0 ? "up" : "down"} ${Math.abs(s.change)}`}</li>
                ))}
              </ul>
            </Card>
            <Card title="Improvement plan">
              <ol className="space-y-4">
                {stats.suggestions.map((s) => (
                  <li key={s.title} className="border-l-2 border-line pl-4">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-sm text-muted">{s.detail} <span>({s.competency})</span></p>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
          {weak.length > 0 && (
            <Card title="Questions to revisit" className="mt-4">
              <ul className="divide-y divide-line">
                {weak.map((w) => (
                  <li key={w.href}>
                    <Link href={w.href} className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm hover:underline">
                      <span>{w.question}</span><span className="tabular-nums text-muted">{w.score}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  );
}
