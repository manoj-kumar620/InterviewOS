import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { latestResume } from "@/server/resume/service";
import { ResumeActions } from "./resume-actions";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumePage() {
  const user = await requireUser();
  const current = await latestResume(await getDb(), user.id);
  return (
    <>
      <PageHeader title="Your resume" description="Questions are drawn from the skills and projects in it." />
      {current && (
        <Card title="Current file" className="mb-4">
          <p className="break-all font-medium">{current.fileName}</p>
          <p className={`text-sm ${current.status === "failed" ? "text-bad" : "text-muted"}`}>
            {current.status === "ready" ? "Analysed." : (current.error ?? "Analysis has not finished.")}
          </p>
          <ResumeActions id={current.id} status={current.status} />
        </Card>
      )}
      <Card title={current ? "Replace it" : "Upload"}>
        <UploadForm />
      </Card>
    </>
  );
}
