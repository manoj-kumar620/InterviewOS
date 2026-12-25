import type { Metadata } from "next";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { latestResume } from "@/server/resume/service";
import { SkillEditor } from "./skill-editor";

export const metadata: Metadata = { title: "Resume analysis" };

export default async function AnalysisPage() {
  const user = await requireUser();
  const current = await latestResume(await getDb(), user.id);
  if (current?.status !== "ready" || !current.analysis) {
    return (
      <>
        <PageHeader title="Resume analysis" />
        <EmptyState title="Nothing to show yet" action={<ButtonLink href="/resume">Go to resume</ButtonLink>}>
          {current?.error ?? "Upload a resume to see your skills and experience here."}
        </EmptyState>
      </>
    );
  }
  const { summary, yearsOfExperience, experience, education, gaps } = current.analysis;
  return (
    <>
      <PageHeader title="Resume analysis" description={summary} action={<ButtonLink href="/interviews">Practise with these skills</ButtonLink>} />
      <p className="mb-4 text-sm text-muted">Read by AI from {current.fileName}{yearsOfExperience > 0 && `, about ${yearsOfExperience} years of experience`}. Check it and correct anything that is wrong.</p>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Skills"><SkillEditor key={current.id} id={current.id} initial={current.skills ?? []} /></Card>
        <Card title="An interviewer may probe">
          {gaps.length ? <ul className="list-disc space-y-2 pl-5 text-sm">{gaps.map((g, i) => <li key={i}>{g}</li>)}</ul> : <p className="text-sm text-muted">Nothing stood out.</p>}
        </Card>
        <Card title="Experience">
          {experience.length ? experience.map((job, i) => (
            <div key={i} className="mb-4 last:mb-0">
              <p className="font-medium">{[job.title, job.company].filter(Boolean).join(", ")}</p>
              <p className="text-sm text-muted">{job.period}</p>
              <ul className="mt-1 list-disc pl-5 text-sm">{job.highlights.map((h, n) => <li key={n}>{h}</li>)}</ul>
            </div>
          )) : <p className="text-sm text-muted">No work experience found.</p>}
        </Card>
        <Card title="Education">
          {education.length ? education.map((e, i) => (
            <p key={i} className="mb-3 text-sm last:mb-0"><span className="block font-medium">{e.degree}</span><span className="text-muted">{[e.institution, e.year].filter(Boolean).join(" · ")}</span></p>
          )) : <p className="text-sm text-muted">No education found.</p>}
        </Card>
      </div>
    </>
  );
}
