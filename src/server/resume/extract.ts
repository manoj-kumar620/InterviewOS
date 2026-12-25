import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { AppError } from "../errors.ts";
import { resumeError } from "../../lib/utils.ts";

export type FileType = "pdf" | "docx";

const MAX_PAGES = 10;
const MAX_CHARS = 40_000;
const MAX_UNZIPPED = 30 * 1024 * 1024;

/** Trusts neither the extension nor the browser's content type: the first bytes must match. */
export function detectType(name: string, bytes: Uint8Array): FileType {
  const problem = resumeError({ name, size: bytes.length });
  if (problem) throw new AppError(problem);
  const head = Buffer.from(bytes.subarray(0, 5)).toString("latin1");
  if (name.toLowerCase().endsWith(".pdf") && head === "%PDF-") return "pdf";
  if (name.toLowerCase().endsWith(".docx") && head.startsWith("PK\x03\x04")) return "docx";
  throw new AppError("The file contents do not match its type.");
}

// ponytail: trusts the sizes declared in the zip directory. Enough with a 5 MB upload cap; sandbox parsing if not.
function unzippedSize(bytes: Uint8Array) {
  const zip = Buffer.from(bytes);
  let total = 0;
  for (let at = zip.indexOf("PK\x01\x02", 0, "latin1"); at >= 0 && at + 28 <= zip.length; at = zip.indexOf("PK\x01\x02", at + 4, "latin1")) {
    total += zip.readUInt32LE(at + 24);
  }
  return total;
}

/** Plain text of the resume. An empty string means a PDF with no text layer (a scan). */
export async function readText(type: FileType, bytes: Uint8Array): Promise<string> {
  let text: string;
  try {
    if (type === "docx") {
      if (unzippedSize(bytes) > MAX_UNZIPPED) throw new AppError("That document is too large once unpacked.");
      text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
    } else {
      // pdf.js takes ownership of the array it is given, so hand it a copy.
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      if (pdf.numPages > MAX_PAGES) throw new AppError(`Please upload a resume of at most ${MAX_PAGES} pages.`);
      text = (await extractText(pdf, { mergePages: true })).text;
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("The file could not be read. It may be damaged or password protected.");
  }
  text = text.replace(/\0/g, "").trim();
  if (text.length > MAX_CHARS) throw new AppError("That document is too long to be a resume.");
  if (type === "docx" && !text) throw new AppError("No readable text was found in that document.");
  return text;
}
