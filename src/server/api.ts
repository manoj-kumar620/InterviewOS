import { getUser } from "./auth/session";
import { getDb, type Db } from "./db";
import { AppError } from "./errors";

/** Runs an API handler for the signed-in user and turns errors into safe JSON. */
export async function withUser(handler: (db: Db, userId: string) => Promise<Response>): Promise<Response> {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  try {
    return await handler(await getDb(), user.id);
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
