"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui";

export function ResumeActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function call(url: string, method: string) {
    setPending(true);
    setError("");
    const response = await fetch(url, { method }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setPending(false);
    if (!response?.ok) return setError(result?.error ?? "Could not reach the server.");
    router.refresh();
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {status === "ready"
        ? <ButtonLink href="/resume/analysis">View analysis</ButtonLink>
        : <Button disabled={pending} onClick={() => call(`/api/resumes/${id}/analyze`, "POST")}>{pending ? "Working…" : "Try analysis again"}</Button>}
      <Button variant="ghost" disabled={pending} onClick={() => window.confirm("Delete this resume and its analysis?") && call(`/api/resumes/${id}`, "DELETE")}>Delete</Button>
      <p role="alert" className="w-full text-sm text-bad">{error}</p>
    </div>
  );
}
