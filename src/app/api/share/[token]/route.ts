// STUB (owner: Person A, ticket A8). Public, no auth: read-only report for a valid token.
import { handle } from "@/lib/auth/server";
import { fixtureReport } from "@/lib/fixtures";
import type { SharedReportResponse } from "@/types/api";

export const GET = handle<RouteContext<"/api/share/[token]">>(async (_request, ctx) => {
  const { token } = await ctx.params;
  if (token.length < 20) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(fixtureReport satisfies SharedReportResponse);
});
