import { interviewTypes } from "@/lib/interview";
import { ThemeToggle } from "@/components/client";
import { ButtonLink, Card, Logo } from "@/components/ui";

const steps = [
  ["Add your resume", "Skills and projects are picked out so questions are about your work."],
  ["Talk it through", "Answer out loud. Follow-up questions dig into what you actually said."],
  ["Read the scorecard", "Scores point to lines in your transcript, with what to do next."],
];

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8">
      <header className="flex items-center justify-between gap-2 py-4">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <ButtonLink href="/sign-in" variant="ghost">Sign in</ButtonLink>
          <ButtonLink href="/sign-up" className="max-sm:hidden">Get started</ButtonLink>
        </div>
      </header>

      <main>
        <section className="grid items-center gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-24">
          <div>
            <h1 className="font-display text-4xl leading-tight sm:text-6xl">Rehearse the interview before it counts.</h1>
            <p className="mt-5 max-w-md text-lg text-muted">Voice practice for HR, technical, behavioral and managerial rounds, built around your resume. In English, Hindi or Hinglish.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/sign-up">Start practising</ButtonLink>
            </div>
          </div>
          <Card title="From a sample scorecard">
            <p className="text-sm text-muted">“How did you find the bottleneck?”</p>
            <blockquote className="my-3 border-l-2 border-accent pl-3 text-sm">…so I memoised the rows and moved the filter state down.</blockquote>
            <p className="text-sm">Good method and a clear fix. <strong>Say how much faster it became.</strong></p>
          </Card>
        </section>

        <section aria-labelledby="how" className="border-t border-line py-14">
          <h2 id="how" className="font-display text-3xl">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span className="font-mono text-sm text-accent">0{i + 1}</span>
                <h3 className="mt-2 font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="rounds" className="border-t border-line py-14">
          <h2 id="rounds" className="font-display text-3xl">Rounds you can practise</h2>
          <dl className="mt-6 divide-y divide-line">
            {Object.values(interviewTypes).map((t) => (
              <div key={t.title} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr_auto] sm:gap-6">
                <dt className="font-medium">{t.title}</dt>
                <dd className="text-muted">{t.summary}</dd>
                <dd className="text-sm text-muted">about {t.minutes} min</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-sm text-muted">Practice scores are guidance from the words you say, not a hiring prediction.</footer>
    </div>
  );
}
