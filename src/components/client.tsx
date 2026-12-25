"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createAuthClient } from "better-auth/react";
import { Suspense } from "react";
import { Button, Logo } from "./ui";

const authClient = createAuthClient();

function SignOut() {
  return (
    <Button variant="ghost" onClick={async () => {
      const result = await authClient.signOut().catch(() => null);
      // Full load on purpose: drops every cached screen of the previous user.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      if (result && !result.error) window.location.assign("/sign-in");
      else window.alert("Could not sign out. Check your connection and try again.");
    }}>
      Sign out
    </Button>
  );
}

export function ThemeToggle() {
  return (
    <Button variant="ghost" aria-label="Switch between light and dark theme"
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        localStorage.setItem("theme", dark ? "dark" : "light");
      }}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
    </Button>
  );
}

const nav = [
  ["/dashboard", "Dashboard"],
  ["/interviews", "Practise"],
  ["/resume", "Resume"],
  ["/history", "History"],
  ["/analytics", "Analytics"],
  ["/settings", "Settings"],
];

function CurrentNav() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="grid grid-cols-3 gap-1 p-1 sm:flex lg:flex-col">
      {nav.map(([href, label]) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-lg px-3 text-sm max-sm:justify-center ${current ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-sunken hover:text-fg"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="print:block! lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-3">Skip to content</a>
      <aside className="border-b border-line bg-surface px-3 py-2 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-5">
        <div className="flex items-center justify-between px-1 lg:mb-6">
          <Logo />
          <ThemeToggle />
        </div>
        {/* The path is unknown while prerendering pages with ids, so plain links stand in. */}
        <Suspense fallback={<NavLinks pathname="" />}>
          <CurrentNav />
        </Suspense>
        <div className="lg:mt-auto lg:border-t lg:border-line lg:pt-2"><SignOut /></div>
      </aside>
      <div className="min-w-0">
        <main id="main" className="mx-auto max-w-5xl px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
