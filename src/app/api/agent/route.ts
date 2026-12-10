// G4 (ticket B8). Report data comes from the real report builder (B6); the fixture is a
// fallback only for local UI work (AUTH_DISABLED + no Firebase service account).
import { handle, requireUser, useFixtures } from "@/lib/auth/server";
import { adkRunner } from "@/lib/agent/adk";
import { AgentOutputError, answerQuestionnaire } from "@/lib/agent/answer";
import { fixtureReport } from "@/lib/fixtures";
import { productionReportDeps } from "@/lib/report/deps";
import { loadReport } from "@/lib/report/load";
import { AgentRequestSchema } from "@/types/api";
import { parsePeriodId } from "@/types/domain";

export const maxDuration = 60; // tool calls plus a Gemini round trip or two; Hobby allows up to 300s

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const body = AgentRequestSchema.parse(await request.json());
  const period = parsePeriodId(body.period);

  let report = { ...fixtureReport, period };
  if (!useFixtures()) {
    const outcome = await loadReport(productionReportDeps(), user.uid, period);
    if (outcome.kind !== "report") {
      return Response.json({ error: outcome.error }, { status: outcome.kind === "not_found" ? 404 : 400 });
    }
    report = outcome.report;
  }
  try {
    return Response.json(await answerQuestionnaire(report, body.questionnaire, adkRunner));
  } catch (error) {
    if (error instanceof AgentOutputError) {
      console.error("G4 reply failed validation", error);
      return Response.json({ error: "The agent's reply could not be validated. Try again." }, { status: 502 });
    }
    throw error;
  }
});
