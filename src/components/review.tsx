import { criterionLabels } from "@/lib/interview";
import type { AnswerReview } from "@/lib/report";

export function Points({ title, items, tone }: { title: string; items?: string[]; tone?: "good" | "warn" | "bad" }) {
  if (!items?.length) return null;
  const tones = { good: "text-good", warn: "text-warn", bad: "text-bad" };
  return (
    <div>
      <h4 className={`text-sm font-semibold ${tone ? tones[tone] : ""}`}>{title}</h4>
      <ul className="mt-1 list-disc pl-5 text-sm">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  );
}

/** Your answer beside a reference answer, then what was right, missed and wrong. */
export function ReviewBody({ review, answer }: { review: AnswerReview; answer: React.ReactNode }) {
  const subjective = review.round !== "technical";
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-line p-4">
          <h4 className="mb-2 text-sm font-semibold">Your answer</h4>
          <div className="space-y-2 text-sm">{answer}</div>
        </section>
        {review.idealAnswer && (
          <section className="rounded-lg border border-line bg-sunken p-4">
            <h4 className="mb-2 text-sm font-semibold">{subjective ? "One strong way to answer" : "Reference answer"}</h4>
            <p className="text-sm whitespace-pre-line">{review.idealAnswer}</p>
            <p className="mt-2 text-xs text-muted">Written by AI. Other answers can be just as good.</p>
          </section>
        )}
      </div>
      <div>
        <h4 className="text-sm font-semibold">Why this score</h4>
        <p className="mt-1 text-sm">{review.feedback}</p>
        <p className="mt-1 text-sm"><strong>Next time:</strong> {review.improvement}</p>
        <p className="mt-1 text-xs text-muted">{Object.entries(review.ratings).map(([key, value]) => `${criterionLabels[key]} ${value}/5`).join(" · ")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Points title={subjective ? "What worked" : "Correct points"} items={review.correct} tone="good" />
        <Points title="Missing points" items={review.missing} tone="warn" />
        <Points title="Incorrect statements" items={review.incorrect} tone="bad" />
        <Points title="Strong points" items={review.strong} />
      </div>
      {(review.structure || review.keyPoints?.length || review.related?.length) ? (
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">How to improve</summary>
          <div className="space-y-3">
            {review.structure && <div><h4 className="text-sm font-semibold">Answer structure</h4><p className="mt-1 text-sm whitespace-pre-line">{review.structure}</p></div>}
            <Points title="Remember" items={review.keyPoints} />
            <Points title="Related questions" items={review.related} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
