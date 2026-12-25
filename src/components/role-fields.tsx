"use client";

import { MAX_ROLE_SKILLS, proficiencies, type CareerRole, type Catalog, type ChosenSkill } from "@/lib/career";
import { Combobox } from "./combobox";
import { Button } from "./ui";

export type RoleChoice = { industry: string; role: string; skills: ChosenSkill[] };

/** Industry, target role and skills. Shared by onboarding, settings and interview setup. */
export function RoleFields({ catalog, value, onChange, saved = [] }: { catalog: Catalog; value: RoleChoice; onChange: (next: RoleChoice) => void; saved?: CareerRole[] }) {
  // The chosen industry's roles come first; searching still finds every role.
  const ordered = [...catalog.roles].sort((a, b) => Number(b.industry === value.industry) - Number(a.industry === value.industry));
  const roleOptions = [
    ...catalog.recent.map((r) => ({ value: r, group: "Recently used" })),
    ...ordered.filter((r) => !catalog.recent.includes(r.name)).map((r) => ({ value: r.name, group: r.industry })),
  ];
  const chosen = new Set(value.skills.map((s) => s.name.toLowerCase()));
  const suggested = (catalog.roles.find((r) => r.name === value.role)?.skills ?? []).filter((s) => !chosen.has(s.toLowerCase()));

  const setSkills = (skills: ChosenSkill[]) => onChange({ ...value, skills: skills.slice(0, MAX_ROLE_SKILLS) });
  const add = (names: string[]) => setSkills([...value.skills, ...names.filter((n) => !chosen.has(n.toLowerCase())).map((name) => ({ name, level: "Intermediate" as const, primary: false }))]);
  const update = (name: string, change: Partial<ChosenSkill>) => setSkills(value.skills.map((s) => (s.name === name ? { ...s, ...change } : s)));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Combobox label="Industry" value={value.industry} placeholder="Search industries" options={catalog.industries.map((i) => ({ value: i }))}
          onChange={(industry) => onChange({ ...value, industry })} />
        <Combobox label="Target role" value={value.role} placeholder="Search or type a role" options={roleOptions}
          onChange={(role) => {
            const known = catalog.roles.find((r) => r.name === role);
            const mine = saved.find((r) => r.role === role);
            onChange({
              role,
              industry: mine?.industry || known?.industry || value.industry,
              // Skills belong to a role: bring back the saved ones, otherwise start fresh.
              skills: role === value.role ? value.skills : mine?.skills ?? [],
            });
          }} />
      </div>

      {suggested.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Suggested for {value.role}</p>
            <Button variant="ghost" onClick={() => add(suggested)}>Add all</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggested.map((s) => <Button key={s} variant="secondary" aria-label={`Add ${s}`} onClick={() => add([s])}>+ {s}</Button>)}
          </div>
        </div>
      )}

      <Combobox label="Add a skill or technology" value="" placeholder="Search or type a skill" hint={`Up to ${MAX_ROLE_SKILLS}. Mark the ones to focus on as primary.`}
        options={catalog.skills.filter((s) => !chosen.has(s.toLowerCase())).map((s) => ({ value: s }))} onChange={(s) => add([s])} />

      {value.skills.length ? (
        <ul aria-label="Selected skills" className="divide-y divide-line rounded-lg border border-line">
          {value.skills.map((s) => (
            <li key={s.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm">
              <span className="mr-auto font-medium">{s.name}</span>
              <select aria-label={`Proficiency in ${s.name}`} className="min-h-11 rounded-lg border border-line-strong bg-surface px-2 text-sm" value={s.level} onChange={(e) => update(s.name, { level: e.target.value as ChosenSkill["level"] })}>
                {proficiencies.map((p) => <option key={p}>{p}</option>)}
              </select>
              <label className="flex min-h-11 cursor-pointer items-center gap-1.5">
                <input type="checkbox" className="accent-(--accent)" checked={s.primary} onChange={(e) => update(s.name, { primary: e.target.checked })} />
                Primary
              </label>
              <Button variant="ghost" aria-label={`Remove ${s.name}`} onClick={() => setSkills(value.skills.filter((x) => x.name !== s.name))}>Remove</Button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No skills selected yet. Questions will follow the role alone.</p>}
    </div>
  );
}
