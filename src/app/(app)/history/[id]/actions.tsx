"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function ScorecardActions({ id }: { id: string }) {
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm("Delete this interview, its transcript and scorecard?")) return;
    const response = await fetch(`/api/interviews/${id}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) return setError("Could not delete. Please try again.");
    // Full load on purpose: drops cached screens that still show this interview.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/history");
  }

  return (
    <>
      <Button variant="secondary" onClick={() => {
        // Open every answer so the printout is complete.
        document.querySelectorAll("details").forEach((d) => (d.open = true));
        window.print();
      }}>Print or save as PDF</Button>
      <Button variant="ghost" onClick={remove}>Delete</Button>
      <p role="alert" className="w-full text-sm text-bad">{error}</p>
    </>
  );
}
