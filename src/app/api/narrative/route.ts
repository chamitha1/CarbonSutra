// G3 (ticket B7). Report data comes from the fixture until B6 provides the real report builder.
import { handle, requireUser } from "@/lib/auth/server";
import { draftNarrative } from "@/lib/ai/narrative/draft";
import { generateNarrative } from "@/lib/ai/narrative/generate";
import { fixtureReport } from "@/lib/fixtures";
import { NarrativeRequestSchema, type NarrativeResponse } from "@/types/api";
import { parsePeriodId } from "@/types/domain";

export const maxDuration = 60; // Gemini call, possibly twice (retry); Hobby allows up to 300s

export const POST = handle(async (request) => {
  await requireUser(request);
  const { period } = NarrativeRequestSchema.parse(await request.json());
  const report = { ...fixtureReport, period: parsePeriodId(period) }; // TODO(B6): load the real report
  const narrative = await generateNarrative(report, draftNarrative);
  return Response.json(narrative satisfies NarrativeResponse);
});
