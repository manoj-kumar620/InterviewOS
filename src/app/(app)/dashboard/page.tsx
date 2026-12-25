import type { Metadata } from "next";
import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { SessionList } from "@/components/session-list";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { summarise } from "@/server/interview/analytics";
import { listInterviews } from "@/server/interview/service";
import { getRoles } from "@/server/profile";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const [roles, rows] = await Promise.all([getRoles(db, user.id), listInterviews(db, user.id)]);
  const primary = roles[0];
  const stats = summarise(rows);
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} description={primary ? `Preparing for ${primary.role}.` : "Add a target role in Settings."}
        action={<ButtonLink href="/interviews">Start an interview</ButtonLink>} />
      {primary && (
        <Card title="Your target roles" className="mb-4" action={<Link href="/settings" className="text-sm text-accent underline">Edit</Link>}>
          <ul className="flex flex-wrap gap-2">{roles.map((r) => <li key={r.role}><Badge tone={r.isPrimary ? "accent" : "neutral"}>{r.role}</Badge></li>)}</ul>
          {primary.skills.length > 0 && <p className="mt-3 text-sm text-muted">{primary.skills.map((s) => s.name).join(" · ")}</p>}
        </Card>
      )}
      {stats.latest === null ? (
        <EmptyState title="No scorecards yet" action={<ButtonLink href="/resume" variant="secondary">Add your resume</ButtonLink>}>
          Finish one interview and your scores will appear here.
        </EmptyState>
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
