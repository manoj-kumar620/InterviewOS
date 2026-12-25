"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { RoleFields } from "@/components/role-fields";
import { Button, Card, Choices, Field, SelectField } from "@/components/ui";
import { MAX_ROLES, type CareerRole, type Catalog } from "@/lib/career";
import { experienceLevels, interestOptions, languages } from "@/lib/options";

const authClient = createAuthClient();
type Profile = { experience: string; interests: string[]; language: string; goals: string };
const blank: CareerRole = { role: "", industry: "", skills: [], isPrimary: false };

export function SettingsForm({ name, profile, roles: initial, catalog }: { name: string; profile: Profile; roles: CareerRole[]; catalog: Catalog }) {
  const [roles, setRoles] = useState<CareerRole[]>(initial.length ? initial : [{ ...blank, isPrimary: true }]);
  const [open, setOpen] = useState(0);
  const current = roles[open] ?? roles[0];
  const change = (next: CareerRole[]) => {
    setStatus(null);
    setRoles(next);
  };
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setPending(true);
    setStatus(null);
    try {
      const renamed = await authClient.updateUser({ name: String(data.get("name")).trim() });
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          roles: roles.filter((r) => r.role),
          goals: data.get("goals"),
          experience: data.get("experience"),
          interests: data.getAll("interests"),
          language: data.get("language"),
        }),
      });
      if (renamed.error || !response.ok) throw new Error();
      setStatus({ ok: true, text: "Saved." });
    } catch {
      setStatus({ ok: false, text: "Could not save. Please try again." });
    }
    setPending(false);
  }

  async function remove(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    if (!window.confirm("Permanently delete your account and all its data?")) return;
    const result = await authClient.deleteUser({ password }).catch(() => null);
    // Full load on purpose: drops every cached screen of the previous user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (result && !result.error) return window.location.assign("/");
    setDeleteError(result?.error?.message ?? "Could not reach the server.");
  }

  return (
    <>
      <form method="post" className="space-y-4" onSubmit={save} onChange={() => setStatus(null)}>
        <Card title="Profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" name="name" defaultValue={name} required maxLength={100} />
            <SelectField label="Experience" name="experience" options={[...experienceLevels]} defaultValue={profile.experience || experienceLevels[0]} />
            <div className="sm:col-span-2"><Field label="Career goals" name="goals" defaultValue={profile.goals} maxLength={500} /></div>
          </div>
        </Card>
        <Card title="Career preferences">
          <p className="mb-4 text-sm text-muted">Save up to {MAX_ROLES} roles. The primary one is filled in when you set up an interview. Past interviews keep the role they were made with.</p>
          <div role="group" aria-label="Your roles" className="mb-4 flex flex-wrap gap-2">
            {roles.map((r, i) => (
              <Button key={i} variant={i === open ? "primary" : "secondary"} aria-pressed={i === open} onClick={() => setOpen(i)}>
                {r.role || "New role"}{r.isPrimary && " · Primary"}
              </Button>
            ))}
            {roles.length < MAX_ROLES && <Button variant="ghost" onClick={() => { change([...roles, blank]); setOpen(roles.length); }}>+ Add a role</Button>}
          </div>
          <RoleFields key={open} catalog={catalog} value={current} onChange={(next) => change(roles.map((r) => (r === current ? { ...r, ...next } : r)))} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" disabled={current.isPrimary || !current.role} onClick={() => change(roles.map((r) => ({ ...r, isPrimary: r === current })))}>Make primary</Button>
            <Button variant="ghost" disabled={roles.length === 1} onClick={() => { const rest = roles.filter((r) => r !== current); change(current.isPrimary ? rest.map((r, i) => ({ ...r, isPrimary: i === 0 })) : rest); setOpen(0); }}>Remove this role</Button>
          </div>
        </Card>
        <Card title="Interview preferences">
          <div className="space-y-4">
            <Choices legend="Interests" name="interests" multiple options={[...interestOptions]} defaultValue={profile.interests} />
            <Choices legend="Default language" name="language" options={[...languages]} defaultValue={profile.language} />
          </div>
        </Card>
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
          <p role="status" className={`text-sm ${status?.ok ? "text-good" : "text-bad"}`}>{status?.text}</p>
        </div>
      </form>
      <Card title="Delete account" className="mt-8">
        <p className="mb-3 text-sm text-muted">This removes your account and profile. It cannot be undone.</p>
        <form method="post" onSubmit={remove} className="flex max-w-md flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1"><Field label="Confirm your password" name="password" type="password" autoComplete="current-password" required /></div>
          <Button type="submit" variant="danger">Delete account</Button>
        </form>
        <p role="alert" className="mt-2 text-sm text-bad">{deleteError}</p>
      </Card>
    </>
  );
}
