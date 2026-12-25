"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, EmptyState, inputClass } from "@/components/ui";
import { MAX_SKILLS, skillLevels, type Skill } from "@/lib/skills";

export function SkillEditor({ id, initial }: { id: string; initial: Skill[] }) {
  const router = useRouter();
  const [skills, setSkills] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  function change(next: Skill[]) {
    setSkills(next);
    setDirty(true);
    setStatus(null);
  }

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("skill")).trim();
    if (name && skills.length < MAX_SKILLS && !skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      change([...skills, { name, category: "Tool", level: "Working", evidence: "" }]);
    }
    form.reset();
  }

  async function save() {
    setPending(true);
    const response = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ skills }),
    }).catch(() => null);
    setPending(false);
    setDirty(!response?.ok);
    setStatus(response?.ok ? { ok: true, text: "Saved." } : { ok: false, text: "Could not save. Please try again." });
    if (response?.ok) router.refresh();
  }

  return (
    <>
      {skills.length ? (
        <ul className="divide-y divide-line">
          {skills.map((skill, i) => (
            <li key={skill.name} className="flex flex-wrap items-center gap-2 py-3">
              <div className="mr-auto min-w-0">
                <p className="font-medium">{skill.name}</p>
                {skill.evidence && <p className="text-sm text-muted">{skill.evidence}</p>}
              </div>
              <select aria-label={`Level of ${skill.name}`} value={skill.level} className={`${inputClass} w-auto!`}
                onChange={(e) => change(skills.map((s, n) => (n === i ? { ...s, level: e.target.value as Skill["level"] } : s)))}>
                {skillLevels.map((level) => <option key={level}>{level}</option>)}
              </select>
              <Button variant="ghost" aria-label={`Remove ${skill.name}`} onClick={() => change(skills.filter((_, n) => n !== i))}>Remove</Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No skills listed">Add at least one so questions can be tailored.</EmptyState>}
      <form onSubmit={add} className="mt-4 flex gap-2">
        <input name="skill" aria-label="Skill name" placeholder="Add a skill" required maxLength={40} className={inputClass} />
        <Button type="submit" variant="secondary">Add</Button>
      </form>
      <div className="mt-4 flex items-center gap-4">
        <Button disabled={!dirty || pending} onClick={save}>{pending ? "Saving…" : "Save skills"}</Button>
        <p role="status" className={`text-sm ${status?.ok ? "text-good" : "text-bad"}`}>{status?.text ?? (dirty ? <span className="text-muted">Unsaved changes</span> : null)}</p>
      </div>
    </>
  );
}
