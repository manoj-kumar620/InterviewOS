"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createAuthClient } from "better-auth/react";
import { Suspense, useState } from "react";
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
    <nav aria-label="Main" className="flex flex-col gap-1 py-1">
      {nav.map(([href, label]) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-lg px-3 text-sm ${current ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-sunken hover:text-fg"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  // Below the large breakpoint the links sit behind a menu button, so the page starts at the top.
  const [open, setOpen] = useState(false);
  return (
    <div className="print:block! lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-3">Skip to content</a>
      <aside onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="sticky top-0 z-30 max-h-dvh overflow-y-auto border-b border-line bg-surface px-3 py-2 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0 lg:py-5">
        <div className="flex items-center justify-between px-1 lg:mb-6">
          <Logo />
          <div className="flex items-center">
            <ThemeToggle />
            <Button variant="ghost" className="lg:hidden" aria-label="Menu" aria-expanded={open} aria-controls="app-menu" onClick={() => setOpen(!open)}>
              <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"} />
              </svg>
            </Button>
          </div>
        </div>
        {/* A tap on any link closes the menu. */}
        <div id="app-menu" onClick={() => setOpen(false)} className={`${open ? "block" : "hidden"} lg:flex lg:flex-1 lg:flex-col`}>
          {/* The path is unknown while prerendering pages with ids, so plain links stand in. */}
          <Suspense fallback={<NavLinks pathname="" />}>
            <CurrentNav />
          </Suspense>
          <div className="border-t border-line pt-2 lg:mt-auto"><SignOut /></div>
        </div>
      </aside>
      <div className="min-w-0">
        <main id="main" className="mx-auto max-w-5xl px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
