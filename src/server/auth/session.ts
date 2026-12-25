import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from ".";

/** The signed-in user, verified against the database, or null. */
export const getUser = cache(async () => {
  const requestHeaders = await headers();
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: requestHeaders });
  return result ? { id: result.user.id, name: result.user.name, email: result.user.email } : null;
});

/** For pages. Every read of user data must go through this or getUser. */
export async function requireUser() {
  return (await getUser()) ?? redirect("/sign-in");
}
