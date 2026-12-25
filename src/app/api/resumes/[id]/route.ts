import { withUser } from "@/server/api";
import { deleteResume, skillsInput, updateSkills } from "@/server/resume/service";

export async function PATCH(request: Request, context: RouteContext<"/api/resumes/[id]">) {
  return withUser(async (db, userId) => {
    const input = skillsInput.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "Check the skill names and try again." }, { status: 400 });
    await updateSkills(db, userId, (await context.params).id, input.data.skills);
    return Response.json({ ok: true });
  });
}

export async function DELETE(_request: Request, context: RouteContext<"/api/resumes/[id]">) {
  return withUser(async (db, userId) => {
    await deleteResume(db, userId, (await context.params).id);
    return Response.json({ ok: true });
  });
}
