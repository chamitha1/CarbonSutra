import { describe, expect, it, vi } from "vitest";
import type { AgentResponse } from "@/types/api";
import { ApiRequestError } from "@/components/auth/api-fetch";
import { MAX_QUESTIONNAIRE_CHARS, runAsk } from "./ask-flow";

const PERIOD = "2025-04-01_2026-03-31";
const reply: AgentResponse = {
  runner: "adk",
  answers: [
    { question: "Total Scope 2?", status: "answered", answer: "12.3 tCO2e", toolCitations: ["getTotals"] },
  ],
};

describe("runAsk", () => {
  it("sends the trimmed questionnaire and period to the agent and returns its reply", async () => {
    const requestAnswers = vi.fn(async () => reply);
    const result = await runAsk(requestAnswers, { questionnaire: "  Total Scope 2?\n", period: PERIOD });
    expect(requestAnswers).toHaveBeenCalledWith({ questionnaire: "Total Scope 2?", period: PERIOD });
    expect(result).toEqual({ ok: true, response: reply });
  });

  it("does not call the agent for an empty questionnaire", async () => {
    const requestAnswers = vi.fn(async () => reply);
    expect(await runAsk(requestAnswers, { questionnaire: "   ", period: PERIOD })).toEqual({
      ok: false,
      error: "Paste the questionnaire first.",
    });
    expect(requestAnswers).not.toHaveBeenCalled();
  });

  it("does not call the agent when the questionnaire is over the limit", async () => {
    const requestAnswers = vi.fn(async () => reply);
    const result = await runAsk(requestAnswers, {
      questionnaire: "x".repeat(MAX_QUESTIONNAIRE_CHARS + 1),
      period: PERIOD,
    });
    expect(result).toEqual({ ok: false, error: "The questionnaire is longer than 20,000 characters." });
    expect(requestAnswers).not.toHaveBeenCalled();
  });

  it("shows the server's message when the agent route rejects the request", async () => {
    const requestAnswers = async () => {
      throw new ApiRequestError(502, "The agent's reply could not be validated. Try again.");
    };
    expect(await runAsk(requestAnswers, { questionnaire: "Q?", period: PERIOD })).toEqual({
      ok: false,
      error: "The agent's reply could not be validated. Try again.",
    });
  });

  it("shows a generic message when the request fails for another reason", async () => {
    const requestAnswers = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await runAsk(requestAnswers, { questionnaire: "Q?", period: PERIOD })).toEqual({
      ok: false,
      error: "Could not reach the agent. Check your connection and try again.",
    });
  });
});
