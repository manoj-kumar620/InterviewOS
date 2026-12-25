import { withUser } from "@/server/api";
import { createInput, createInterview } from "@/server/interview/service";

export const maxDuration = 200;

export async function POST(request: Request) {
  return withUser(async (db, userId) => {
    const input = createInput.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "Check the interview options and try again." }, { status: 400 });
    return Response.json({ id: await createInterview(db, userId, input.data) }, { status: 201 });
  });
}
