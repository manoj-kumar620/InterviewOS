import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BarList } from "@/components/charts";
import { ReviewBody } from "@/components/review";
import { Badge, buttonClass, ButtonLink, Card, PageHeader, Stat } from "@/components/ui";
import { Replay } from "@/components/voice/replay";
import { interviewTypes } from "@/lib/interview";
import { sessionMetrics, verdict } from "@/lib/scoring";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { findInterview, turnsOf } from "@/server/interview/service";
import { usageByStep } from "@/server/interview/usage";
import { voiceConfig } from "@/server/voice/config";
import { ScorecardActions } from "./actions";

export const metadata: Metadata = { title: "Scorecard" };

const List = ({ items, empty }: { items: string[]; empty: string }) =>
  items.length ? <ul className="mt-1 list-disc pl-5 text-sm">{items.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p className="mt-1 text-sm text-muted">{empty}</p>;

const usageSteps = { questions: "Preparing questions", replies: "Interviewer replies", scoring: "Scoring", practice: "Practice attempts" };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export default async function Scorecard({ params }: PageProps<"/history/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const row = await findInterview(db, user.id, id).catch(() => notFound());
  const report = row.report;
  if (!report) redirect(`/room/${id}`);
  const turns = await turnsOf(db, user.id, id);
  const usage = await usageByStep(db, id);
  const metrics = sessionMetrics(report);
  const voiceId = (await voiceConfig()).voices[0]?.id ?? "";
  const measured = [["Technical knowledge", metrics.technical], ["Communication", metrics.communication], ["Problem solving", metrics.problemSolving]]
    .flatMap(([name, score]) => (score === null ? [] : [{ name: name as string, score: score as number }]));
  return (
    <>
      <PageHeader title={`${interviewTypes[row.type].title} scorecard`} description={`${row.config?.role ? `${row.config.role} · ` : ""}${formatDate(row.createdAt)} · ${row.language} · ${row.difficulty}`}
        action={<ButtonLink href={`/interviews/setup/${row.type}`} className="print:hidden">Practise again</ButtonLink>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.6fr]">
        <Stat label="Overall score" value={`${report.overall}/100`} note={`${report.answered} of ${report.planned} questions answered. Practice guidance, not a hiring prediction.`} />
        <Card title="Summary"><p>{report.summary}</p></Card>
        <Card title="Session figures">
          <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[["Questions", report.planned], ...Object.entries(metrics.counts)].map(([name, value]) => (
              <div key={name}><dt className="text-muted">{name}</dt><dd className="font-display text-2xl">{value}</dd></div>
            ))}
          </dl>
          <BarList items={measured} />
        </Card>
        <Card title="Question scores">
          <BarList items={report.answers.map((a, i) => ({ name: `${i + 1}. ${a.topic || a.competency}`, score: a.score }))} />
          {metrics.strongest.length > 0 && <p className="mt-4 text-sm"><strong>Strongest topics:</strong> {metrics.strongest.map((t) => t.name).join(", ")}</p>}
          {metrics.weakest.length > 0 && <p className="mt-1 text-sm"><strong>Weakest topics:</strong> {metrics.weakest.map((t) => t.name).join(", ")}</p>}
        </Card>
        <Card title="By skill"><BarList items={report.competencies} /></Card>
        <Card title="Feedback">
          <h3 className="text-sm font-semibold text-good">Strengths</h3>
          <List items={report.strengths} empty="None stood out yet." />
          <h3 className="mt-4 text-sm font-semibold text-warn">Weaknesses</h3>
          <List items={report.weaknesses} empty="None noted." />
          <h3 className="mt-4 text-sm font-semibold">What to practise</h3>
          <List items={report.suggestions.map((s) => `${s.title}: ${s.detail}`)} empty="No suggestions." />
        </Card>
      </div>
      {row.config && row.config.skills.length > 0 && (
        <Card title="Chosen for this interview" className="mt-4">
          <p className="mb-3 text-sm text-muted">{[row.config.industry, row.config.experience, `${row.config.minutes} minutes`, `${row.config.personality} interviewer`].filter(Boolean).join(" · ")}</p>
          <ul className="flex flex-wrap gap-2">{row.config.skills.map((s) => <li key={s.name}><Badge tone={s.primary ? "accent" : "neutral"}>{s.name} · {s.level}</Badge></li>)}</ul>
        </Card>
      )}
      <Card title="Answer comparison" className="mt-4">
        <div className="divide-y divide-line">
          {report.answers.map((a, i) => (
            <details key={i} className="py-3">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-medium">
                <span className="mr-auto">{a.question}</span>
                <Badge tone={a.score >= 75 ? "good" : a.score >= 40 ? "accent" : "warn"}>{a.score}% · {verdict(a.score)}</Badge>
              </summary>
              <div className="mt-3 mb-4 flex flex-wrap gap-2 print:hidden">
                <Replay text={a.question} language={row.language} voiceId={voiceId} />
                {a.at && <ButtonLink href={`/history/${id}/practice/${a.at[0]}-${a.at[1]}`} variant="secondary">Practise this question again</ButtonLink>}
              </div>
              <ReviewBody review={a} answer={
                a.at ? turns.filter((t) => t.round === a.at![0] && t.question === a.at![1] && !(t.speaker === "interviewer" && t.text === a.question))
                  .filter((t, n, all) => t.speaker === "candidate" || all.slice(n + 1).some((later) => later.speaker === "candidate")).map((t) => (
                  <div key={t.seq}>
                    {t.speaker === "interviewer" ? <p className="text-muted">Follow-up: {t.text}</p> : <p>{t.text}</p>}
                    {t.original && t.original !== t.text && <p className="mt-1 text-xs text-muted">As first transcribed: {t.original}</p>}
                  </div>
                )) : <p className="text-muted">{a.quote || "See the transcript below."}</p>
              } />
            </details>
          ))}
        </div>
      </Card>
      <Card title="How this is scored" className="mt-4">
        <p className="text-sm text-muted">AI rates each answer from 1 to 5 on the criteria listed with it. Technical questions weigh accuracy, understanding and completeness most. HR, behavioral and managerial questions have no single right answer and are rated on relevance, clarity, professionalism, structure, specificity, reasoning and examples. The app turns the ratings into a score out of 100: 75 and above counts as correct, 40 to 74 as partly correct. Only the words are assessed, never your voice, accent or personality.</p>
      </Card>
      <Card title="Transcript" className="mt-4">
        <details>
          <summary className="min-h-11 cursor-pointer text-sm">Show the full conversation</summary>
          {turns.map((t) => <p key={t.seq} className="mt-2 text-sm"><strong>{t.speaker === "candidate" ? "You" : "Interviewer"}:</strong> {t.text}</p>)}
        </details>
      </Card>
      <Card title="AI token usage" className="mt-4 print:hidden">
        {usage.length ? (
          <table className="w-full max-w-md text-right text-sm">
            <thead><tr className="text-muted"><th className="py-1 text-left font-normal">Step</th><th className="font-normal">Input</th><th className="font-normal">Output</th><th className="font-normal">Total</th></tr></thead>
            <tbody>
              {[...Object.entries(usageSteps).flatMap(([step, name]) => usage.filter((u) => u.step === step).map((u) => ({ ...u, name }))),
                { name: "All steps", input: sum(usage.map((u) => u.input)), output: sum(usage.map((u) => u.output)) }].map((u) => (
                <tr key={u.name} className="border-t border-line last:font-semibold">
                  <th scope="row" className="py-1.5 text-left [font-weight:inherit]">{u.name}</th>
                  <td>{u.input.toLocaleString("en-IN")}</td><td>{u.output.toLocaleString("en-IN")}</td><td>{(u.input + u.output).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-sm text-muted">Not recorded for this interview.</p>}
        <p className="mt-2 text-xs text-muted">As reported by the AI provider. Requests that failed without a reply are not counted, and resume reading and voice are not part of an interview&apos;s total.</p>
      </Card>
      <div className="mt-6 flex flex-wrap gap-3 print:hidden">
        <a href={`/api/interviews/${id}/report`} download className={buttonClass("secondary")}>Download report</a>
        <ScorecardActions id={id} />
      </div>
    </>
  );
}
