import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getCatalog } from "@/server/catalog";
import { getDb } from "@/server/db";
import { getProfile, getRoles } from "@/server/profile";
import { Wizard } from "./wizard";

export const metadata: Metadata = { title: "Get started" };

export default async function Onboarding() {
  const user = await requireUser();
  const db = await getDb();
  const [catalog, profile, roles] = await Promise.all([getCatalog(db, user.id), getProfile(db, user.id), getRoles(db, user.id)]);
  return <Wizard catalog={catalog} profile={profile} roles={roles} />;
}
