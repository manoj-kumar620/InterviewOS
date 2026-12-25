"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { resumeError } from "@/lib/utils";

export function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState(false);

  function pick(next: File | undefined) {
    if (!next || pending) return;
    const problem = resumeError(next);
    setError(problem ?? "");
    setFile(problem ? null : next);
  }

  async function upload() {
    const body = new FormData();
    body.set("file", file!);
    setPending(true);
    setError("");
    const response = await fetch("/api/resumes", { method: "POST", body }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setPending(false);
    if (!response?.ok) return setError(result?.error ?? "Could not reach the server. Check your connection and try again.");
    setFile(null);
    router.refresh();
    if (result.status === "ready") router.push("/resume/analysis");
  }

  return (
    <>
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
        className={`block cursor-pointer rounded-xl border border-dashed p-10 text-center focus-within:outline-2 focus-within:outline-accent hover:bg-sunken ${over ? "border-accent bg-accent-soft" : "border-line-strong"}`}>
        <input type="file" accept=".pdf,.docx" disabled={pending} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        <span className="block font-medium">Drop a resume here, or choose a file</span>
        <span className="mt-1 block text-sm text-muted">PDF or DOCX, up to 5 MB</span>
      </label>
      <p role="alert" className="mt-3 text-sm text-bad">{error}</p>
      {file && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm">
          <span className="min-w-0 break-all">{file.name} · {Math.ceil(file.size / 1024)} KB</span>
          <Button variant="ghost" disabled={pending} onClick={() => setFile(null)}>Remove</Button>
        </div>
      )}
      <p className="mt-4 text-xs text-muted">Your resume is sent to an AI service (Google Gemini or Anthropic&apos;s Claude) to pick out skills and experience. On Gemini&apos;s free tier, Google may use it to improve its products. You can delete the file at any time.</p>
      <Button className="mt-3" disabled={!file || pending} onClick={upload}>{pending ? "Analysing…" : "Upload and analyse"}</Button>
      <p role="status" className="mt-2 text-sm text-muted">{pending && "This can take up to a minute. Keep this page open."}</p>
    </>
  );
}
