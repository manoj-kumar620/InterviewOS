import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { interviewTypes, type InterviewType } from "@/lib/interview";
import { requireUser } from "@/server/auth/session";
import { getCatalog } from "@/server/catalog";
import { getDb } from "@/server/db";
import { getProfile, getRoles } from "@/server/profile";
import { latestReadyResume } from "@/server/resume/service";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Set up interview" };
export const generateStaticParams = () => Object.keys(interviewTypes).map((type) => ({ type }));

export default async function Setup({ params }: PageProps<"/interviews/setup/[type]">) {
  const user = await requireUser();
  const { type } = await params;
  if (!Object.hasOwn(interviewTypes, type)) notFound();
  const db = await getDb();
  const [{ language, experience }, roles, catalog, resume] = await Promise.all([getProfile(db, user.id), getRoles(db, user.id), getCatalog(db, user.id), latestReadyResume(db, user.id)]);
  return (
    <>
      <PageHeader title="Set up your interview" description="Change anything here. It applies to this interview only." />
      <SetupForm key={type} type={type as InterviewType} language={language} experience={experience} roles={roles} catalog={catalog} hasResume={!!resume} />
    </>
  );
}
