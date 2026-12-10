// B6: GET /api/ledger?period=<PeriodId>. Defaults to the company's reporting period.
// Fixture fallback only for local UI work (AUTH_DISABLED + no Firebase service account).
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureLedgerRows, fixturePeriod } from "@/lib/fixtures";
import { productionReportDeps } from "@/lib/report/deps";
import { loadLedger } from "@/lib/report/load";
import { PeriodIdSchema, parsePeriodId } from "@/types/domain";
import type { LedgerResponse } from "@/types/api";

export const GET = handle(async (request) => {
  const user = await requireUser(request);
  const raw = new URL(request.url).searchParams.get("period");
  const period = raw ? parsePeriodId(PeriodIdSchema.parse(raw)) : null;

  if (
    process.env.NODE_ENV !== "production" &&
    process.env.AUTH_DISABLED === "true" &&
    !process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  ) {
    return Response.json({ period: period ?? fixturePeriod, rows: fixtureLedgerRows } satisfies LedgerResponse);
  }

  const outcome = await loadLedger(productionReportDeps(), user.uid, period);
  if (outcome.kind !== "ledger") {
    return Response.json({ error: outcome.error }, { status: outcome.kind === "not_found" ? 404 : 400 });
  }
  return Response.json(outcome.ledger satisfies LedgerResponse);
});
