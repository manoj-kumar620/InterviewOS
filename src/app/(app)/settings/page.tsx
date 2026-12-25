import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { getCatalog } from "@/server/catalog";
import { getDb } from "@/server/db";
import { getProfile, getRoles } from "@/server/profile";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  const db = await getDb();
  const [profile, roles, catalog] = await Promise.all([getProfile(db, user.id), getRoles(db, user.id), getCatalog(db, user.id)]);
  return (
    <>
      <PageHeader title="Profile and settings" description={user.email} />
      <SettingsForm name={user.name} profile={profile} roles={roles} catalog={catalog} />
    </>
  );
}
