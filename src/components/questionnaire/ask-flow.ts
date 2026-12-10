/**
 * Submitting a questionnaire to the agent, with the network call injected so the validation
 * and error handling can be unit-tested. use-questionnaire.ts binds the real /api/agent call.
 */
import type { AgentRequest, AgentResponse } from "@/types/api";
import { ApiRequestError } from "@/components/auth/api-fetch";

/** Same limit as AgentRequestSchema in src/types/api.ts. */
export const MAX_QUESTIONNAIRE_CHARS = 20_000;

export type AskResult = { ok: true; response: AgentResponse } | { ok: false; error: string };

export async function runAsk(
  requestAnswers: (request: AgentRequest) => Promise<AgentResponse>,
  input: { questionnaire: string; period: string },
): Promise<AskResult> {
  const questionnaire = input.questionnaire.trim();
  if (!questionnaire) return { ok: false, error: "Paste the questionnaire first." };
  if (questionnaire.length > MAX_QUESTIONNAIRE_CHARS) {
    return {
      ok: false,
      error: `The questionnaire is longer than ${MAX_QUESTIONNAIRE_CHARS.toLocaleString("en-US")} characters.`,
    };
  }

  try {
    return { ok: true, response: await requestAnswers({ questionnaire, period: input.period }) };
  } catch (err) {
    if (err instanceof ApiRequestError) return { ok: false, error: err.message };
    return { ok: false, error: "Could not reach the agent. Check your connection and try again." };
  }
}
