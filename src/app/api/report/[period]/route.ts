// STUB (owner: Person B, ticket B6). GET /api/report/<PeriodId>
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureReport } from "@/lib/fixtures";
import { PeriodIdSchema, parsePeriodId } from "@/types/domain";
import type { ReportResponse } from "@/types/api";

export const GET = handle<RouteContext<"/api/report/[period]">>(async (request, ctx) => {
  await requireUser(request);
  const period = parsePeriodId(PeriodIdSchema.parse((await ctx.params).period));
  return Response.json({ ...fixtureReport, period } satisfies ReportResponse);
});
