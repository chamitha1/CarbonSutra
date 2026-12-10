/**
 * B3: ADK agent test. An LlmAgent with the getTotals tool (over fixtures) must run inside
 * the deployed Next.js server. Throwaway-grade: B8 replaces this with the full 5-tool agent.
 * The agent never computes emissions; getTotals returns what the engine already stored.
 */
import "server-only";
import { Gemini, InMemoryRunner, LlmAgent, FunctionTool, isFinalResponse, stringifyContent } from "@google/adk";
import { G4AnswerSchema, type G4Answer } from "@/types/ai";
import type { Period } from "@/types/domain";
import { fixtureTools, TOOL_DESCRIPTIONS } from "./tools";

const INSTRUCTION = `You answer sustainability questionnaires for a company.
Every figure you state must come from the getTotals tool. Never calculate or estimate.
If the tool cannot answer a question, set status to "needs_data" and say what is missing.
Reply with JSON only, no prose and no code fences, in this shape:
{"answers":[{"question":string,"status":"answered"|"needs_data","answer":string,"toolCitations":string[],"missing"?:string}]}
toolCitations lists the tool names an answer relies on, for example ["getTotals"].`;

function parseModelJson(text: string): unknown {
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(stripped);
}

export async function runAdkAgent(params: {
  companyId: string;
  period: Period;
  questionnaire: string;
}): Promise<G4Answer> {
  const { companyId, period, questionnaire } = params;

  const getTotals = new FunctionTool({
    name: "getTotals",
    description: TOOL_DESCRIPTIONS.getTotals,
    execute: async () => fixtureTools.getTotals({ companyId, period }),
  });

  const agent = new LlmAgent({
    name: "questionnaire_agent",
    model: new Gemini({
      model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
      apiKey: process.env.GEMINI_API_KEY,
    }),
    instruction: INSTRUCTION,
    tools: [getTotals],
  });

  const runner = new InMemoryRunner({ agent, appName: "carbonsutra" });
  let finalText = "";
  try {
    for await (const event of runner.runEphemeral({
      userId: companyId,
      newMessage: { role: "user", parts: [{ text: questionnaire }] },
    })) {
      if (event.errorCode || event.errorMessage) {
        throw new Error(`ADK model error ${event.errorCode ?? ""}: ${event.errorMessage ?? ""}`);
      }
      if (isFinalResponse(event)) finalText = stringifyContent(event);
    }
  } finally {
    await runner.close();
  }

  // Zod-parse before anything is returned. A failure is "needs review", never "accept".
  return G4AnswerSchema.parse(parseModelJson(finalText));
}
