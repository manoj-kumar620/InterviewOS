import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { listInterviews } from "@/server/interview/service";
import { usageTotals } from "@/server/interview/usage";
import { HistoryList } from "./history-list";

export const metadata: Metadata = { title: "History" };

export default async function History() {
  const user = await requireUser();
  const db = await getDb();
  const [rows, tokens] = await Promise.all([listInterviews(db, user.id), usageTotals(db, user.id)]);
  // Only what the list needs goes to the browser.
  const items = rows.map(({ id, type, language, createdAt, overallScore, config }) => ({ id, type, language, createdAt, overallScore, config: config && { role: config.role }, tokens: tokens.get(id) }));
  return (
    <>
      <PageHeader title="Interview history" description="Every interview and its scorecard." />
      <HistoryList items={items} />
    </>
  );
}
