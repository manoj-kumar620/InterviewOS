import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// First line only: checks that a session cookie exists. Pages and APIs verify it against the database.
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/sign-in", request.url));
}

export const config = {
  matcher: ["/(dashboard|onboarding|resume|interviews|room|history|analytics|settings)/:path*"],
};
