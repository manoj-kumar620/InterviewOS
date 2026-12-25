"use client";

import { createAuthClient } from "better-auth/react";
import Link from "next/link";
import { useState } from "react";
import { Button, Field } from "@/components/ui";

const authClient = createAuthClient();

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const signUp = mode === "sign-up";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const credentials = { email: String(data.get("email")), password: String(data.get("password")) };
    setPending(true);
    setError("");
    try {
      const result = signUp
        ? await authClient.signUp.email({ ...credentials, name: String(data.get("name")).trim() })
        : await authClient.signIn.email(credentials);
      if (result.error) {
        setError(result.error.status === 429 ? "Too many attempts. Wait a moment and try again." : (result.error.message ?? "Something went wrong."));
        setPending(false);
        return;
      }
      // A full load, so nothing cached for a previous user survives.
      window.location.assign(signUp ? "/onboarding" : "/dashboard");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <>
      <h1 className="font-display text-3xl">{signUp ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-sm text-muted">{signUp ? "A minute to set up, then your first question." : "Sign in to continue your practice."}</p>
      {/* method=post keeps the password out of the URL if the form is sent before scripts load. */}
      <form method="post" className="mt-6 space-y-4" onSubmit={submit}>
        {signUp && <Field label="Full name" name="name" autoComplete="name" required maxLength={100} />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" required minLength={8}
          autoComplete={signUp ? "new-password" : "current-password"} hint={signUp ? "At least 8 characters." : undefined} />
        <p role="alert" className="text-sm text-bad">{error}</p>
        <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
          {pending ? "Please wait…" : signUp ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-center text-sm text-muted">
        {signUp ? "Already registered? " : "New here? "}
        <Link href={signUp ? "/sign-in" : "/sign-up"} className="text-accent underline">{signUp ? "Sign in" : "Create an account"}</Link>
      </p>
    </>
  );
}
