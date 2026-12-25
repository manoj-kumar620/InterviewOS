import { withUser } from "@/server/api";
import { retryResume } from "@/server/resume/service";

export const maxDuration = 200;

export async function POST(_request: Request, context: RouteContext<"/api/resumes/[id]/analyze">) {
  return withUser(async (db, userId) => {
    const row = await retryResume(db, userId, (await context.params).id);
    return Response.json({ id: row.id, status: row.status, error: row.error });
  });
}
