/**
 * G4 ADK runner: an LlmAgent with the five read-only report tools. B3 recorded GO for ADK
 * inside the Next.js server (docs: issue #11). The agent never computes emissions; its tools
 * return what the engine already stored, and answerQuestionnaire validates the reply.
 */
import "server-only";
import { FunctionTool, Gemini, InMemoryRunner, LlmAgent, isFinalResponse, stringifyContent } from "@google/adk";
import type { AgentRunner } from "./answer";
import { TOOL_DESCRIPTIONS, TOOL_NAMES } from "./tools";

const INSTRUCTION = `You answer a buyer's sustainability questionnaire for a company, using only your tools.
Answer every question in the questionnaire, in order. Every figure you state must be copied exactly from a tool result.
Never calculate, add, round, convert, compare or estimate. Do not state percentages or changes over time.
Call listMissingData before saying that data is unavailable.
If the tools cannot answer a question, set status to "needs_data", say what is missing, and do not guess.
Reply with JSON only, no prose and no code fences, in this shape:
{"answers":[{"question":string,"status":"answered"|"needs_data","answer":string,"toolCitations":string[],"missing"?:string}]}
Every answer object has all of "question", "status", "answer" and "toolCitations" (an empty array when no tool was used); "missing" is only for needs_data.
toolCitations lists the names of the tools an answered question relies on, for example ["getTotals"].`;

function parseModelJson(text: string): unknown {
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(stripped);
  } catch {
    return null; // not JSON: answerQuestionnaire rejects it as invalid
  }
}

/** A Gemini function response must be a JSON object, so array results are wrapped. */
export const asObject = (result: unknown): Record<string, unknown> =>
  Array.isArray(result) ? { result } : (result as Record<string, unknown>);

export const adkRunner: AgentRunner = {
  name: "adk",
  async run(questionnaire, tools) {
    const functionTools = TOOL_NAMES.map(
      (name) => new FunctionTool({ name, description: TOOL_DESCRIPTIONS[name], execute: async () => asObject(await tools[name]()) }),
    );
    const agent = new LlmAgent({
      name: "questionnaire_agent",
      model: new Gemini({
        model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
        apiKey: process.env.GEMINI_API_KEY,
      }),
      instruction: INSTRUCTION,
      tools: functionTools,
    });
    const runner = new InMemoryRunner({ agent, appName: "carbonsutra" });
    let finalText = "";
    try {
      for await (const event of runner.runEphemeral({
        userId: "questionnaire",
        newMessage: { role: "user", parts: [{ text: questionnaire }] },
      })) {
        // The ADK reports model failures as events, not exceptions.
        if (event.errorCode || event.errorMessage) {
          throw new Error(`ADK model error ${event.errorCode ?? ""}: ${event.errorMessage ?? ""}`);
        }
        if (isFinalResponse(event)) finalText = stringifyContent(event);
      }
    } finally {
      await runner.close();
    }
    return parseModelJson(finalText);
  },
};
