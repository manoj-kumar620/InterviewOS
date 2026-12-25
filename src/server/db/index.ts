import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Embedded Postgres for development and tests. Omit `dir` for an in-memory database. */
export async function createLocalDb(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  if (dir) (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}

async function connect(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    return drizzle(process.env.DATABASE_URL, { schema });
  }
  // A deployment that forgot DATABASE_URL must fail, not quietly write to local disk.
  if (process.env.NODE_ENV === "production" && !process.env.PGLITE_DIR) throw new Error("DATABASE_URL is not set");
  return createLocalDb(process.env.PGLITE_DIR || ".data/pglite");
}

// Kept on globalThis so hot reload does not open a second connection to the same files.
const cache = globalThis as { db?: Promise<Db> };

export function getDb(): Promise<Db> {
  cache.db ??= connect().catch((error) => {
    cache.db = undefined;
    throw error;
  });
  return cache.db;
}
