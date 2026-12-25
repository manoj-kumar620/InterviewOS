import { MAX_RESUME_BYTES } from "@/lib/utils";
import { withUser } from "@/server/api";
import { uploadResume } from "@/server/resume/service";

export const maxDuration = 200;

export async function POST(request: Request) {
  return withUser(async (db, userId) => {
    // Refuse oversized bodies before reading them into memory. The extra covers multipart framing.
    const length = Number(request.headers.get("content-length"));
    if (!length || length > MAX_RESUME_BYTES + 64 * 1024) {
      return Response.json({ error: "The file is larger than 5 MB." }, { status: 413 });
    }
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose a file to upload." }, { status: 400 });
    const row = await uploadResume(db, userId, { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
    return Response.json({ id: row.id, status: row.status, error: row.error }, { status: 201 });
  });
}
