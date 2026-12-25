import { withUser } from "@/server/api";
import { deleteInterview } from "@/server/interview/service";

export async function DELETE(_request: Request, context: RouteContext<"/api/interviews/[id]">) {
  return withUser(async (db, userId) => {
    await deleteInterview(db, userId, (await context.params).id);
    return Response.json({ ok: true });
  });
}
