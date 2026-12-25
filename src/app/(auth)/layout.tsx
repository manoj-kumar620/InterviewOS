import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/client";
import { Logo } from "@/components/ui";
import { getUser } from "@/server/auth/session";

const points = [
  ["Questions for your role", "Pick the job and skills you are preparing for."],
  ["Answer out loud", "In English, Hindi or Hinglish, with follow-ups."],
  ["Know what to fix", "A score for each question and a stronger way to answer."],
];

// Sign-in and sign-up links anywhere then lead a signed-in user straight to their dashboard.
// Checked against the database, so an expired cookie cannot cause a redirect loop.
async function SkipIfSignedIn() {
  if (await getUser()) redirect("/dashboard");
  return null;
}

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      <Suspense fallback={null}>
        <SkipIfSignedIn />
      </Suspense>
      <aside className="hidden flex-col justify-center bg-accent px-12 py-16 text-accent-fg lg:flex xl:px-20">
        <p className="max-w-md font-display text-4xl leading-tight xl:text-5xl">Walk into the interview already practised.</p>
        <ul className="mt-10 max-w-md space-y-6">
          {points.map(([title, text]) => (
            <li key={title} className="flex gap-4">
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-fg text-sm font-bold text-accent">✓</span>
              <span><strong className="block font-medium">{title}</strong><span className="text-sm">{text}</span></span>
            </li>
          ))}
        </ul>
      </aside>
      <div className="flex min-h-dvh flex-col bg-accent-soft px-4 py-4 sm:px-8 lg:bg-bg">
        <div className="flex items-center justify-between gap-2">
          <Logo />
          <ThemeToggle />
        </div>
        <main className="m-auto w-full max-w-md py-8">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg sm:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
