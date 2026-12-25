import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { interviewTypes } from "@/lib/interview";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { findInterview, turnsOf } from "@/server/interview/service";
import { voiceConfig } from "@/server/voice/config";
import { Room } from "./room";

export const metadata: Metadata = { title: "Interview room" };

export default async function Page({ params }: PageProps<"/room/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const row = await findInterview(db, user.id, id).catch(() => notFound());
  if (row.status === "completed") redirect(`/history/${id}`);
  return (
    <Room key={id} id={id} title={[interviewTypes[row.type].title, row.config?.role].filter(Boolean).join(" · ")} language={row.language}
      rounds={row.plan.rounds.map((r) => ({ kind: r.kind, count: r.questions.length }))}
      initialTurns={await turnsOf(db, user.id, id)} initialFinished={row.finished} voice={await voiceConfig()} />
  );
}
