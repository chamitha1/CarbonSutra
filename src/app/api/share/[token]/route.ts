// A8 (owner: Person A). Public, no auth: the read-only report behind an active share link.
// A missing or revoked link is a 404, the same as a wrong token.
import { handle, useFixtures } from "@/lib/auth/server";
import { fixtureReport } from "@/lib/fixtures";
import { getSharedReport } from "@/lib/share/share";
import { productionShareDeps } from "@/lib/share/deps";
import type { SharedReportResponse } from "@/types/api";

export const GET = handle<RouteContext<"/api/share/[token]">>(async (_request, ctx) => {
  const { token } = await ctx.params;
  if (token.length < 20) return Response.json({ error: "Not found" }, { status: 404 });

  if (useFixtures()) return Response.json(fixtureReport satisfies SharedReportResponse);

  const outcome = await getSharedReport(productionShareDeps(), token);
  if (outcome.kind !== "report") return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(outcome.report satisfies SharedReportResponse);
});
