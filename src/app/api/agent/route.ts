// B3: runs the ADK LlmAgent (getTotals over fixtures). B8 replaces the tools with the full set.
import { handle, requireUser } from "@/lib/auth/server";
import { runAdkAgent } from "@/lib/agent/adk";
import { AgentRequestSchema, type AgentResponse } from "@/types/api";
import { parsePeriodId } from "@/types/domain";

export const maxDuration = 60;

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const body = AgentRequestSchema.parse(await request.json());
  const answer = await runAdkAgent({
    companyId: user.uid,
    period: parsePeriodId(body.period),
    questionnaire: body.questionnaire,
  });
  return Response.json({ ...answer, runner: "adk" } satisfies AgentResponse);
});
