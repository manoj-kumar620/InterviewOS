import { withUser } from "@/server/api";
import { AppError } from "@/server/errors";
import { createReport, reportMarkdown } from "@/server/interview/report";
import { findInterview } from "@/server/interview/service";

export const maxDuration = 200;

export async function POST(_request: Request, context: RouteContext<"/api/interviews/[id]/report">) {
  return withUser(async (db, userId) => {
    const report = await createReport(db, userId, (await context.params).id);
    return Response.json({ overall: report.overall });
  });
}

/** The scorecard as a downloadable file. */
export async function GET(_request: Request, context: RouteContext<"/api/interviews/[id]/report">) {
  return withUser(async (db, userId) => {
    const row = await findInterview(db, userId, (await context.params).id);
    if (!row.report) throw new AppError("This interview has not been scored yet.", 404);
    return new Response(reportMarkdown({ ...row, report: row.report }), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "content-disposition": `attachment; filename="interviewos-scorecard-${row.createdAt.toISOString().slice(0, 10)}.md"`,
      },
    });
  });
}
