// STUB (owner: Person B, ticket B6). GET /api/ledger?period=<PeriodId>
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureLedgerRows, fixturePeriod } from "@/lib/fixtures";
import type { LedgerResponse } from "@/types/api";

export const GET = handle(async (request) => {
  await requireUser(request);
  return Response.json({ period: fixturePeriod, rows: fixtureLedgerRows } satisfies LedgerResponse);
});
