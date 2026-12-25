import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createAuth } from "../src/server/auth/index.ts";
import { createLocalDb, type Db } from "../src/server/db/index.ts";
import { account, profile, session, user } from "../src/server/db/schema.ts";
import { getProfile, profileInput, saveProfile } from "../src/server/profile.ts";

process.env.BETTER_AUTH_SECRET = "test-only-secret-that-is-long-enough-123456";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

let db: Db;
let auth: ReturnType<typeof createAuth>;
before(async () => {
  db = await createLocalDb();
  auth = createAuth(db);
});

const call = (path: string, body?: unknown, cookie = "") =>
  auth.handler(new Request(`http://localhost:3000/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", cookie },
    body: body ? JSON.stringify(body) : undefined,
  }));
const cookieOf = (response: Response) => response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const register = async (email: string) => {
  const response = await call("/sign-up/email", { name: "Test", email, password: "correct-horse-9" });
  assert.equal(response.status, 200);
  return { cookie: cookieOf(response), id: ((await response.json()) as { user: { id: string } }).user.id };
};
const sessionUser = async (cookie: string) => ((await (await call("/get-session", undefined, cookie)).json()) as { user: { id: string } } | null)?.user.id;

test("registration creates a session with a protected cookie and hashed password", async () => {
  const response = await call("/sign-up/email", { name: "A", email: "a@example.com", password: "correct-horse-9" });
  assert.equal(response.status, 200);
  assert.match(response.headers.getSetCookie()[0], /HttpOnly/i);
  assert.match(response.headers.getSetCookie()[0], /SameSite=Lax/i);
  const [stored] = await db.select().from(account);
  assert.ok(stored.password && !stored.password.includes("correct-horse-9"));
});

test("sign-in rejects a wrong password, short passwords and duplicate emails", async () => {
  assert.equal((await call("/sign-in/email", { email: "a@example.com", password: "wrong-password" })).status, 401);
  assert.equal((await call("/sign-up/email", { name: "B", email: "b@example.com", password: "short" })).status, 400);
  assert.notEqual((await call("/sign-up/email", { name: "A2", email: "a@example.com", password: "correct-horse-9" })).status, 200);
  assert.equal((await call("/sign-in/email", { email: "a@example.com", password: "correct-horse-9" })).status, 200);
});

test("signing out ends the session", async () => {
  const one = await register("out@example.com");
  assert.equal(await sessionUser(one.cookie), one.id);
  await call("/sign-out", {}, one.cookie);
  assert.equal(await sessionUser(one.cookie), undefined);
  assert.equal(await sessionUser("better-auth.session_token=forged.value"), undefined);
});

test("profiles are isolated per user and validated", async () => {
  const one = await register("one@example.com");
  const two = await register("two@example.com");
  await saveProfile(db, one.id, { targetRole: "Frontend Developer", language: "Hinglish" });
  assert.equal((await getProfile(db, two.id)).targetRole, "");
  await saveProfile(db, two.id, { targetRole: "Designer" });
  await saveProfile(db, one.id, { experience: "0–2 years" });
  assert.deepEqual(await getProfile(db, one.id), { targetRole: "Frontend Developer", experience: "0–2 years", interests: [], language: "Hinglish", goals: "" });
  assert.equal(profileInput.safeParse({ userId: two.id }).success, false);
  assert.equal(profileInput.safeParse({ language: "French" }).success, false);
  assert.equal(profileInput.safeParse({ targetRole: "x".repeat(101) }).success, false);
});

test("deleting an account needs the password and removes all of its data", async () => {
  const gone = await register("gone@example.com");
  await saveProfile(db, gone.id, { targetRole: "QA" });
  assert.notEqual((await call("/delete-user", { password: "wrong-password" }, gone.cookie)).status, 200);
  assert.equal((await call("/delete-user", { password: "correct-horse-9" }, gone.cookie)).status, 200);
  for (const table of [session, account, profile]) {
    assert.equal((await db.select().from(table)).filter((row) => row.userId === gone.id).length, 0);
  }
  assert.equal((await db.select().from(user)).filter((row) => row.id === gone.id).length, 0);
});
