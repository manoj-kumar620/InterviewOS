"use client";

import { useState } from "react";
import { SessionList, type Session } from "@/components/session-list";
import { Button, ButtonLink, Card, EmptyState } from "@/components/ui";
import { interviewTypes, type InterviewType } from "@/lib/interview";

export function HistoryList({ items }: { items: Session[] }) {
  const [filter, setFilter] = useState<InterviewType | "all">("all");
  const shown = items.filter((s) => filter === "all" || s.type === filter);
  return (
    <>
      <div role="group" aria-label="Filter by round" className="mb-4 flex flex-wrap gap-2">
        {(["all", ...Object.keys(interviewTypes)] as (InterviewType | "all")[]).map((id) => (
          <Button key={id} variant={filter === id ? "primary" : "secondary"} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {id === "all" ? "All" : interviewTypes[id].title}
          </Button>
        ))}
      </div>
      {shown.length ? <Card><SessionList items={shown} /></Card> : (
        <EmptyState title="Nothing here yet" action={<ButtonLink href={filter === "all" ? "/interviews" : `/interviews/setup/${filter}`}>Start practising</ButtonLink>}>
          You have no interviews of this kind.
        </EmptyState>
      )}
    </>
  );
}
