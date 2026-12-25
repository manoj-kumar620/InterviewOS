import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read Next's env files by itself.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  // Migrations need Neon's direct host, not the pooled one.
  dbCredentials: { url: (process.env.DATABASE_URL ?? "").replace("-pooler.", ".") },
});
