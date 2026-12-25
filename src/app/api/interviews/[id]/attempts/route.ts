import { withUser } from "@/server/api";
import { createAttempt } from "@/server/interview/attempt";

export const maxDuration = 120;

export async function POST(request: Request, context: RouteContext<"/api/interviews/[id]/attempts">) {
  return withUser(async (db, userId) => {
    const review = await createAttempt(db, userId, (await context.params).id, await request.json().catch(() => null));
    return Response.json({ score: review.score });
  });
}
