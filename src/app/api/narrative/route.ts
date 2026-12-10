// G3 (ticket B7). Report data comes from the real report builder (B6); the fixture is a
// fallback only for local UI work (AUTH_DISABLED + no Firebase service account).
import { handle, requireUser, useFixtures } from "@/lib/auth/server";
import { draftNarrative } from "@/lib/ai/narrative/draft";
import { generateNarrative } from "@/lib/ai/narrative/generate";
import { fixtureReport } from "@/lib/fixtures";
import { productionReportDeps } from "@/lib/report/deps";
import { loadReport } from "@/lib/report/load";
import { NarrativeRequestSchema, type NarrativeResponse } from "@/types/api";
import { parsePeriodId } from "@/types/domain";

export const maxDuration = 60; // Gemini call, possibly twice (retry); Hobby allows up to 300s

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const period = parsePeriodId(NarrativeRequestSchema.parse(await request.json()).period);

  let report = { ...fixtureReport, period };
  if (!useFixtures()) {
    const outcome = await loadReport(productionReportDeps(), user.uid, period);
    if (outcome.kind !== "report") {
      return Response.json({ error: outcome.error }, { status: outcome.kind === "not_found" ? 404 : 400 });
    }
    report = outcome.report;
  }
  const narrative = await generateNarrative(report, draftNarrative);
  return Response.json(narrative satisfies NarrativeResponse);
});
