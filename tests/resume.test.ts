import Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import JSZip from "jszip";
import { analyzeResume, type Analysis } from "../src/server/ai/resume.ts";
import { createAuth } from "../src/server/auth/index.ts";
import { createLocalDb, type Db } from "../src/server/db/index.ts";
import { user } from "../src/server/db/schema.ts";
import { detectType, readText } from "../src/server/resume/extract.ts";
import { removeUserFiles } from "../src/server/storage.ts";
import { DAILY_ANALYSES, deleteResume, latestResume, retryResume, skillsInput, updateSkills, uploadResume } from "../src/server/resume/service.ts";

function pdf(text: string) {
  const stream = text ? `BT /F1 12 Tf 72 720 Td (${text}) Tj ET` : "";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(out, "latin1"));
}

async function docx(text: string) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>');
  zip.file("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

const analysis: Analysis = {
  isResume: true, summary: "Developer", yearsOfExperience: 3,
  skills: [{ name: "React", category: "Framework", level: "Strong", evidence: "Built dashboards" }],
  experience: [], education: [], gaps: [],
};
const ok = async () => analysis;
const broken = async (): Promise<Analysis> => { throw new Error("network down"); };
const file = { name: "cv.pdf", bytes: pdf("React developer with three years of experience") };

let db: Db;
let uploads: string;
before(async () => {
  uploads = await mkdtemp(path.join(tmpdir(), "resumes-"));
  process.env.UPLOAD_DIR = uploads;
  process.env.BETTER_AUTH_SECRET = "test-only-secret-that-is-long-enough-123456";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  db = await createLocalDb();
  for (const id of ["a", "b", "c"]) await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
});
after(() => rm(uploads, { recursive: true, force: true }));
const filesOf = (id: string) => readdir(path.join(uploads, id)).catch(() => [] as string[]);

test("file type is decided by content, not just the name", async () => {
  assert.equal(detectType("cv.pdf", file.bytes), "pdf");
  assert.equal(detectType("cv.docx", await docx("hi")), "docx");
  assert.throws(() => detectType("cv.pdf", Buffer.from("MZ not a pdf")), /do not match/);
  assert.throws(() => detectType("cv.docx", file.bytes), /do not match/);
  assert.throws(() => detectType("cv.exe", file.bytes), /PDF or DOCX/);
});

test("text is extracted from PDF and DOCX, and damaged files are refused", async () => {
  assert.match(await readText("pdf", file.bytes), /React developer/);
  assert.match(await readText("docx", await docx("Python engineer")), /Python engineer/);
  assert.equal(await readText("pdf", pdf("")), "");
  await assert.rejects(readText("pdf", Buffer.from("%PDF-1.4 garbage")), /could not be read/);
  await assert.rejects(readText("docx", await docx("x".repeat(50_000))), /too long/);
});

test("a scanned PDF is sent to the model as a file", async () => {
  let got: object = {};
  await uploadResume(db, "c", { name: "scan.pdf", bytes: pdf("") }, async (source) => { got = source; return analysis; });
  assert.ok("pdf" in got);
});

test("upload stores the file and result; a failure invents nothing and can be retried", async () => {
  const failed = await uploadResume(db, "a", file, broken);
  assert.equal(failed.status, "failed");
  assert.equal(failed.analysis, null);
  assert.match(failed.error!, /try again/);
  assert.equal((await filesOf("a")).length, 1);
  const retried = await retryResume(db, "a", failed.id, ok);
  assert.equal(retried.status, "ready");
  assert.equal(retried.skills![0].name, "React");
});

test("other users cannot read, change, retry or delete a resume", async () => {
  const mine = (await latestResume(db, "a"))!;
  assert.equal(await latestResume(db, "b"), null);
  await assert.rejects(updateSkills(db, "b", mine.id, []), /not found/);
  await assert.rejects(retryResume(db, "b", mine.id, ok), /not found/);
  await assert.rejects(deleteResume(db, "b", mine.id), /not found/);
  assert.equal((await latestResume(db, "a"))!.skills!.length, 1);
});

test("skills can be edited and are validated", async () => {
  const mine = (await latestResume(db, "a"))!;
  await updateSkills(db, "a", mine.id, [{ name: "SQL", category: "Language", level: "Basic", evidence: "" }]);
  const saved = (await latestResume(db, "a"))!;
  assert.equal(saved.skills![0].name, "SQL");
  assert.equal(saved.analysis!.skills[0].name, "React");
  assert.equal(skillsInput.safeParse({ skills: [{ name: "", category: "Tool", level: "Expert", evidence: "" }] }).success, false);
});

test("a new resume replaces the old file, and only after it succeeds", async () => {
  const old = (await latestResume(db, "a"))!;
  await uploadResume(db, "a", file, async () => ({ ...analysis, isResume: false }));
  assert.equal((await filesOf("a")).length, 2);
  const next = await uploadResume(db, "a", file, ok);
  assert.deepEqual(await filesOf("a"), [next.id]);
  assert.notEqual(next.id, old.id);
  await deleteResume(db, "a", next.id);
  assert.deepEqual(await filesOf("a"), []);
});

test("analysis is capped per user per day", async () => {
  for (let i = 0; i < DAILY_ANALYSES; i++) await uploadResume(db, "b", file, ok);
  await assert.rejects(uploadResume(db, "b", file, ok), /limit/);
});

test("deleting an account removes its uploaded files", async () => {
  const auth = createAuth(db);
  const headers = { "content-type": "application/json", origin: "http://localhost:3000" };
  const up = await auth.handler(new Request("http://localhost:3000/api/auth/sign-up/email", { method: "POST", headers, body: JSON.stringify({ name: "D", email: "d@example.com", password: "correct-horse-9" }) }));
  const id = ((await up.json()) as { user: { id: string } }).user.id;
  await uploadResume(db, id, file, ok);
  assert.equal((await filesOf(id)).length, 1);
  const cookie = up.headers.getSetCookie()[0].split(";")[0];
  const gone = await auth.handler(new Request("http://localhost:3000/api/auth/delete-user", { method: "POST", headers: { ...headers, cookie }, body: JSON.stringify({ password: "correct-horse-9" }) }));
  assert.equal(gone.status, 200);
  assert.deepEqual(await filesOf(id), []);
});

const fakeClient = (stop_reason: string, body: string, seen: (request: Record<string, unknown>) => void = () => {}) =>
  new Anthropic({
    apiKey: "test", maxRetries: 0,
    fetch: async (_url, init) => {
      seen(JSON.parse(String(init!.body)));
      return Response.json({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason, content: body ? [{ type: "text", text: body }] : [], usage: { input_tokens: 1, output_tokens: 1 } });
    },
  });

test("the Claude request is well formed and only a complete answer is accepted", async () => {
  let request: Record<string, unknown> = {};
  const result = await analyzeResume({ text: "React" }, fakeClient("end_turn", JSON.stringify(analysis), (r) => (request = r)));
  assert.equal(result.skills[0].name, "React");
  assert.equal(request.model, "claude-opus-5-6");
  assert.equal(request.fallbacks, "default");
  assert.match(JSON.stringify(request.output_config), /json_schema/);
  await assert.rejects(analyzeResume({ text: "x" }, fakeClient("refusal", "")), /No usable reply/);
});

test("a blank UPLOAD_DIR falls back to the default folder", async () => {
  const before = process.env.UPLOAD_DIR;
  process.env.UPLOAD_DIR = "";
  try {
    await removeUserFiles("nobody");
  } finally {
    process.env.UPLOAD_DIR = before;
  }
});
