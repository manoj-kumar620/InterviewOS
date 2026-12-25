import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Points, ReviewBody } from "@/components/review";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { Replay } from "@/components/voice/replay";
import { formatDate } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { scoredQuestion } from "@/server/interview/attempt";
import { voiceConfig } from "@/server/voice/config";
import { Practice } from "./practice";

export const metadata: Metadata = { title: "Practise a question" };

export default async function PracticePage({ params }: PageProps<"/history/[id]/practice/[key]">) {
  const user = await requireUser();
  const { id, key } = await params;
  const [round, question] = key.split("-").map(Number);
  const { row, first, attempts } = await scoredQuestion(await getDb(), user.id, id, round, question).catch(() => notFound());
  const voice = await voiceConfig();
  const latest = attempts.at(-1);
  const scores = [first.score, ...attempts.map((a) => a.review.score)];
  const change = scores.at(-1)! - first.score;
  const covered = attempts.flatMap((a) => a.review.resolved);
  return (
    <>
      <PageHeader title="Practise this question" description={first.question}
        action={<ButtonLink href={`/history/${id}`} variant="secondary">Back to scorecard</ButtonLink>} />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Answer again">
          <div className="mb-4"><Replay text={first.question} language={row.language} voiceId={voice.voices[0]?.id ?? ""} /></div>
          <Practice key={attempts.length} id={id} round={round} question={question} language={row.language} speechToText={voice.speechToText} />
        </Card>
        <Card title="Your progress">
          <ol className="space-y-2 text-sm">
            {scores.map((score, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{i === 0 ? "In the interview" : `Attempt ${i + 1} · ${formatDate(attempts[i - 1].createdAt)}`}</span>
                <Badge tone="accent">{score}%</Badge>
              </li>
            ))}
          </ol>
          {latest && (
            <p className="mt-3 text-sm">
              Previous {scores.at(-2)}%, latest {scores.at(-1)}%. {change >= 0 ? "Up" : "Down"} {Math.abs(change)} points since the interview.
            </p>
          )}
          <div className="mt-4 space-y-3">
            <Points title="Now covered" items={covered} tone="good" />
            <Points title="Still missing" items={(first.missing ?? []).filter((m) => !covered.includes(m))} tone="warn" />
          </div>
        </Card>
      </div>
      {latest && (
        <Card title="Latest attempt" className="mt-4">
          <ReviewBody review={latest.review} answer={<p>{latest.answer}</p>} />
        </Card>
      )}
    </>
  );
}
