// B6: GET /api/report/<PeriodId>. Fixture fallback only for local UI work
// (AUTH_DISABLED + no Firebase service account).
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureReport } from "@/lib/fixtures";
import { productionReportDeps } from "@/lib/report/deps";
import { loadReport } from "@/lib/report/load";
import { PeriodIdSchema, parsePeriodId } from "@/types/domain";
import type { ReportResponse } from "@/types/api";

export const GET = handle<RouteContext<"/api/report/[period]">>(async (request, ctx) => {
  const user = await requireUser(request);
  const period = parsePeriodId(PeriodIdSchema.parse((await ctx.params).period));

  if (
    process.env.NODE_ENV !== "production" &&
    process.env.AUTH_DISABLED === "true" &&
    !process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  ) {
    return Response.json({ ...fixtureReport, period } satisfies ReportResponse);
  }

  const outcome = await loadReport(productionReportDeps(), user.uid, period);
  if (outcome.kind !== "report") {
    return Response.json({ error: outcome.error }, { status: outcome.kind === "not_found" ? 404 : 400 });
  }
  return Response.json(outcome.report satisfies ReportResponse);
});
