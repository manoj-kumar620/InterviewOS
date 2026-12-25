import { withUser } from "@/server/api";
import { answerInput, answerTurn } from "@/server/interview/service";

export const maxDuration = 200;

/** Streams the interviewer's reply as one JSON event per line. */
export async function POST(request: Request, context: RouteContext<"/api/interviews/[id]/turns">) {
  return withUser(async (db, userId) => {
    const input = answerInput.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "Write or say an answer of up to 4000 characters." }, { status: 400 });
    const events = answerTurn(db, userId, (await context.params).id, input.data);
    // Wait for the first event, so "not found" and "has ended" keep their status codes.
    let next = await events.next();
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      async start(controller) {
        let open = true;
        while (!next.done) {
          // If the browser has gone, keep going so the reply is still saved.
          try {
            if (open) controller.enqueue(encoder.encode(`${JSON.stringify(next.value)}\n`));
          } catch {
            open = false;
          }
          try {
            next = await events.next();
          } catch (error) {
            console.error(error);
            if (open) controller.enqueue(encoder.encode(`${JSON.stringify({ error: "Something went wrong. Send your answer again." })}\n`));
            break;
          }
        }
        try {
          controller.close();
        } catch {}
      },
    });
    return new Response(body, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
  });
}
