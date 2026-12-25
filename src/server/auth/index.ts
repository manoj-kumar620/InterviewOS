import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb, type Db } from "../db/index.ts";
import * as schema from "../db/schema.ts";
import { removeUserFiles } from "../storage.ts";

export function createAuth(db: Db) {
  // Without a fixed URL the origin would be taken from the request headers.
  if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_URL) throw new Error("BETTER_AUTH_URL is not set");
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    // Database rows go by cascade; uploaded files have to be removed here.
    user: { deleteUser: { enabled: true, afterDelete: async (deleted) => removeUserFiles(deleted.id) } },
    // Enforced in production by default; counters live in the database so instances share them.
    rateLimit: { storage: "database" },
  });
}

let auth: Promise<ReturnType<typeof createAuth>> | undefined;

export function getAuth() {
  auth ??= getDb().then(createAuth).catch((error) => {
    auth = undefined;
    throw error;
  });
  return auth;
}
