import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/client";
import { ButtonLink, Logo } from "@/components/ui";
import { interviewTypes } from "@/lib/interview";
import { getUser } from "@/server/auth/session";

const icon = (path: string) => (
  <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
  </span>
);

const features = [
  ["M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3", "Speak your answers", "The interviewer asks aloud and you answer by voice, or type when you prefer."],
  ["M4 12h10M10 6l6 6-6 6M20 4v16", "Real follow-ups", "Each reply picks up what you just said and digs one level deeper."],
  ["M3 7h18v13H3zM8 7V4h8v3M3 12h18", "Questions for your role", "Choose a role and skills, from React and Java to Figma and data, or type your own."],
  ["M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6", "Built on your resume", "Add a resume and get asked about your own projects and skills."],
  ["M4 20V10M10 20V4M16 20v-7M22 20H2", "Clear scorecards", "A score per question, what you missed, and a stronger way to answer."],
  ["M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0 0 12 2M18.5 9a7 7 0 0 0-12-2", "Try again and compare", "Redo a weak question and see how the new score compares."],
];

const steps = [
  ["Pick your role", "Choose the job, the skills and the round. Add a resume if you have one."],
  ["Talk it through", "Answer out loud in English, Hindi or Hinglish."],
  ["Improve", "Read the scorecard, practise the weak questions and go again."],
];

const roles = ["React Developer", "Java Developer", "Python Developer", "MERN Stack Developer", "Figma Designer", "UI/UX Designer", "Data Analyst", "DevOps Engineer", "QA Engineer", "Product Manager", "HR Executive", "Digital Marketing Specialist"];

const Heading = ({ id, title, text }: { id: string; title: string; text: string }) => (
  <div className="mx-auto max-w-2xl text-center">
    <h2 id={id} className="font-display text-3xl sm:text-4xl">{title}</h2>
    <p className="mt-3 text-muted">{text}</p>
  </div>
);

const wide = "mx-auto max-w-6xl px-4 sm:px-8";

const signedOut = (
  <>
    <ButtonLink href="/sign-in" variant="ghost">Sign in</ButtonLink>
    <ButtonLink href="/sign-up" className="max-sm:hidden">Get started</ButtonLink>
  </>
);

/** Someone already signed in is offered their dashboard, so the page does not look like a sign-out. */
async function Account() {
  return (await getUser()) ? <ButtonLink href="/dashboard">Go to dashboard</ButtonLink> : signedOut;
}

export default function Landing() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur-sm">
        <div className={`${wide} flex items-center justify-between gap-2 py-3`}>
          <Logo />
          <nav aria-label="Page" className="flex gap-6 text-sm text-muted max-md:hidden">
            <a href="#features" className="hover:text-fg">Features</a>
            <a href="#how" className="hover:text-fg">How it works</a>
            <a href="#rounds" className="hover:text-fg">Rounds</a>
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Suspense fallback={null}>
              <Account />
            </Suspense>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-line bg-accent-soft">
          <div className={`${wide} grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.1fr_1fr]`}>
            <div className="max-lg:text-center">
              <p className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-sm text-muted">AI mock interviews by voice</p>
              <h1 className="mt-5 font-display text-4xl leading-tight sm:text-5xl xl:text-6xl">Rehearse the interview <span className="text-accent">before it counts.</span></h1>
              <p className="mt-5 max-w-lg text-lg text-muted max-lg:mx-auto">Practise HR, technical, behavioral and managerial rounds for the job you want, and see exactly what to improve.</p>
              <div className="mt-8 flex flex-wrap gap-3 max-lg:justify-center">
                <ButtonLink href="/sign-up" className="min-h-12 px-6 text-base">Start practising</ButtonLink>
                <ButtonLink href="/sign-in" variant="secondary" className="min-h-12 px-6 text-base">I have an account</ButtonLink>
              </div>
              <p className="mt-6 text-sm text-muted">English · Hindi · Hinglish</p>
            </div>

            <figure className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-lg sm:p-6">
              <figcaption className="mb-4 flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">Technical round · React Developer</span>
                <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs text-muted">Example</span>
              </figcaption>
              <p className="mr-6 rounded-xl rounded-tl-sm bg-sunken p-3 text-sm">How did you find the bottleneck in that list screen?</p>
              <p className="mt-3 ml-6 rounded-xl rounded-tr-sm bg-accent p-3 text-sm text-accent-fg">I profiled it, memoised the rows and moved the filter state down.</p>
              <div aria-hidden className="my-4 flex h-8 items-center justify-center gap-1">
                {[3, 5, 8, 4, 7, 6, 3, 8, 5, 4, 7, 3, 6, 8, 4, 5, 3].map((h, i) => <span key={i} className="w-1 rounded-full bg-accent" style={{ height: h * 4 }} />)}
              </div>
              <div className="border-t border-line pt-4">
                <div className="flex justify-between text-sm"><span className="font-medium">Score</span><span>72 / 100</span></div>
                <div aria-hidden className="mt-2 h-2 rounded bg-sunken"><div className="h-2 w-[72%] rounded bg-accent" /></div>
                <p className="mt-3 text-sm text-muted">Good method and a clear fix. Say how much faster it became.</p>
              </div>
            </figure>
          </div>
        </section>

        <section aria-labelledby="features" className={`${wide} scroll-mt-20 py-14 sm:py-20`}>
          <Heading id="features" title="Everything a practice interview needs" text="From the first question to the things worth fixing afterwards." />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([path, title, text]) => (
              <li key={title} className="rounded-xl border border-line bg-surface p-6 shadow-xs">
                {icon(path)}
                <h3 className="mt-4 font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="scroll-mt-20 border-y border-line bg-surface py-14 sm:py-20">
          <div className={wide}>
            <Heading id="how" title="How it works" text="Three steps, and you can repeat them as often as you like." />
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map(([title, text], i) => (
                <li key={title} className="text-center">
                  <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent font-display text-xl text-accent-fg">{i + 1}</span>
                  <h3 className="mt-4 font-medium">{title}</h3>
                  <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="rounds" className={`${wide} scroll-mt-20 py-14 sm:py-20`}>
          <Heading id="rounds" title="Rounds you can practise" text="One at a time, or a full interview with a single report." />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(interviewTypes).map(([id, t]) => (
              <li key={id} className={id === "full" ? "lg:col-span-2" : ""}>
                <Link href="/sign-up" className="flex h-full flex-col rounded-xl border border-line bg-surface p-6 transition hover:border-accent hover:bg-accent-soft">
                  <h3 className="font-display text-xl">{t.title}</h3>
                  <p className="mt-2 text-sm text-muted">{t.summary}</p>
                  <p className="mt-auto pt-4 text-sm text-accent">about {t.minutes} min</p>
                </Link>
              </li>
            ))}
          </ul>
          <ul aria-label="Some of the roles" className="mt-10 flex flex-wrap justify-center gap-2">
            {roles.map((r) => <li key={r} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted">{r}</li>)}
            <li className="rounded-full border border-dashed border-line-strong px-3 py-1.5 text-sm">or type your own</li>
          </ul>
        </section>

        <section className={`${wide} pb-14 sm:pb-20`}>
          <div className="rounded-2xl bg-accent px-6 py-10 text-center text-accent-fg sm:py-14">
            <h2 className="font-display text-3xl sm:text-4xl">Your next interview starts here</h2>
            <p className="mx-auto mt-3 max-w-md">Set up a round in a minute and hear the first question.</p>
            <Link href="/sign-up" className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-surface px-6 font-medium text-fg hover:opacity-90">Create your account</Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <p className={wide}>Practice scores are guidance from the words you say, not a hiring prediction.</p>
      </footer>
    </>
  );
}
