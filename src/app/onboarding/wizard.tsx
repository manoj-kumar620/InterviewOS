"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { RoleFields, type RoleChoice } from "@/components/role-fields";
import { Button, Choices, Field, Logo, SelectField } from "@/components/ui";
import type { CareerRole, Catalog } from "@/lib/career";
import { experienceLevels, interestOptions, languages } from "@/lib/options";

const steps = ["Your role", "Interests", "Language and goals"];
type Profile = { experience: string; interests: string[]; language: string; goals: string };

export function Wizard({ catalog, profile, roles }: { catalog: Catalog; profile: Profile; roles: CareerRole[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<RoleChoice>(roles[0] ?? { industry: "", role: "", skills: [] });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function next(e: React.FormEvent) {
    e.preventDefault();
    if (step < steps.length - 1) return setStep(step + 1);
    const data = new FormData(form.current!);
    setPending(true);
    setError("");
    const { role, industry, skills } = choice;
    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        experience: data.get("experience"), interests: data.getAll("interests"), language: data.get("language"), goals: data.get("goals"),
        // The first role is the primary one; any others already saved are kept.
        ...(role && { roles: [{ role, industry, skills, isPrimary: true }, ...roles.slice(1).map((r) => ({ ...r, isPrimary: false }))] }),
      }),
    }).catch(() => null);
    if (response?.ok) return router.push("/resume");
    setError("Could not save your answers. Please try again.");
    setPending(false);
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Logo />
      <p className="mt-8 text-sm text-muted" aria-live="polite">Step {step + 1} of {steps.length}: {steps[step]}</p>
      <div aria-hidden className="mt-2 flex gap-1">
        {steps.map((s, i) => <span key={s} className={`h-1 flex-1 rounded ${i <= step ? "bg-accent" : "bg-sunken"}`} />)}
      </div>
      <form ref={form} onSubmit={next} className="mt-8 space-y-6">
        {/* Hidden steps stay mounted so their answers are still in the form. */}
        <div hidden={step !== 0} className="space-y-4">
          <h1 className="font-display text-3xl">What are you preparing for?</h1>
          <p className="text-sm text-muted">You can change this at any time, and pick a different role for any interview.</p>
          <RoleFields catalog={catalog} value={choice} onChange={setChoice} />
          <SelectField label="Experience" name="experience" options={[...experienceLevels]} defaultValue={profile.experience || experienceLevels[0]} />
        </div>
        <div hidden={step !== 1} className="space-y-4">
          <h1 className="font-display text-3xl">What else should we ask about?</h1>
          <Choices legend="Pick any that apply (optional)" name="interests" multiple options={[...interestOptions]} defaultValue={profile.interests} />
        </div>
        <div hidden={step !== 2} className="space-y-4">
          <h1 className="font-display text-3xl">How do you want to speak?</h1>
          <Choices legend="Interview language" name="language" options={[...languages]} defaultValue={profile.language} />
          <Field label="Career goals (optional)" name="goals" defaultValue={profile.goals} maxLength={500} />
          <p role="alert" className="text-sm text-bad">{error}</p>
        </div>
        <div className="flex justify-between">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
          <Button type="submit" disabled={pending}>{step === steps.length - 1 ? "Add resume" : "Continue"}</Button>
        </div>
      </form>
    </main>
  );
}
