"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RoleFields, type RoleChoice } from "@/components/role-fields";
import { Button, ButtonLink, Card, Choices, inputClass, SelectField } from "@/components/ui";
import type { CareerRole, Catalog } from "@/lib/career";
import { difficulties, durations, interviewTypes, personalities, type InterviewType } from "@/lib/interview";
import { experienceLevels, languages } from "@/lib/options";

export function SetupForm({ type, language, experience, roles, catalog, hasResume }: {
  type: InterviewType; language: string; experience: string; roles: CareerRole[]; catalog: Catalog; hasResume: boolean;
}) {
  const router = useRouter();
  const [round, setRound] = useState(type);
  const [choice, setChoice] = useState<RoleChoice>(roles[0] ?? { industry: "", role: "", skills: [] });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { focus, minutes, summary } = interviewTypes[round];
  const usual = durations.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a));

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!choice.role && !hasResume) return setError("Choose a target role, or add a resume first.");
    setPending(true);
    setError("");
    const response = await fetch("/api/interviews", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: round, language: data.get("language"), difficulty: data.get("difficulty"), focus: data.getAll("focus"),
        industry: choice.industry, role: choice.role, skills: choice.skills,
        experience: data.get("experience"), minutes: Number(data.get("minutes")), personality: data.get("personality"), useResume: data.get("resume") === "on", freshQuestions: data.get("fresh") === "on",
      }),
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setPending(false);
    if (!response?.ok) return setError(result?.error ?? "Could not reach the server. Check your connection and try again.");
    router.push(`/room/${result.id}`);
  }

  return (
    <form method="post" onSubmit={create} className="space-y-4">
      <Card title="Role and skills">
        {roles.length > 1 && (
          <div role="group" aria-label="Your saved roles" className="mb-4 flex flex-wrap gap-2">
            {roles.map((r) => <Button key={r.role} variant={choice.role === r.role ? "primary" : "secondary"} aria-pressed={choice.role === r.role} onClick={() => setChoice(r)}>{r.role}</Button>)}
          </div>
        )}
        <RoleFields catalog={catalog} value={choice} onChange={setChoice} saved={roles} />
      </Card>
      <Card title="Interview">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-medium">
              Interview round
              <select className={`${inputClass} mt-1.5 font-normal`} value={round} onChange={(e) => setRound(e.target.value as InterviewType)}>
                {Object.entries(interviewTypes).map(([id, t]) => <option key={id} value={id}>{t.title}</option>)}
              </select>
            </label>
            <SelectField label="Experience level" name="experience" options={[...experienceLevels]} defaultValue={experience || experienceLevels[1]} />
            <label className="block text-sm font-medium">
              Duration
              <select key={round} name="minutes" className={`${inputClass} mt-1.5 font-normal`} defaultValue={usual}>
                {durations.map((d) => <option key={d} value={d}>{d} minutes</option>)}
              </select>
              <span className="mt-1 block text-xs font-normal text-muted">Sets how many questions are asked.</span>
            </label>
          </div>
          <p className="text-sm text-muted">{summary}</p>
          <Choices key={round} legend={round === "full" ? "Rounds to include" : "Focus areas"} name="focus" multiple options={focus} defaultValue={focus} />
          <Choices legend="Difficulty" name="difficulty" options={[...difficulties]} defaultValue="Intermediate" />
          <Choices legend="Language" name="language" options={[...languages]} defaultValue={language} />
          <Choices legend="Interviewer" name="personality" options={[...personalities]} defaultValue="Professional" />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="resume" className="accent-(--accent)" defaultChecked={hasResume} disabled={!hasResume} />
            Ask questions from my resume{!hasResume && <span className="text-muted"> (no resume added)</span>}
          </label>
        </div>
      </Card>
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input type="checkbox" name="fresh" className="mt-1 accent-(--accent)" />
        <span>Make new questions (uses AI tokens)<span className="block text-muted">Otherwise questions you were asked before with the same role and settings are reused, when there are enough of them.</span></span>
      </label>
      <p role="alert" className="text-sm text-bad">{error}</p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Preparing questions…" : "Enter interview room"}</Button>
        <ButtonLink href="/interviews" variant="ghost">Back</ButtonLink>
      </div>
    </form>
  );
}
