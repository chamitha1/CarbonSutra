"use client";
/** Binds runAsk to POST /api/agent. */
import { useCallback, useState } from "react";
import { apiFetch } from "@/components/auth/api";
import type { AgentRequest, AgentResponse } from "@/types/api";
import { runAsk, type AskResult } from "./ask-flow";

const requestAnswers = (request: AgentRequest) =>
  apiFetch<AgentResponse>("/api/agent", { method: "POST", body: JSON.stringify(request) });

export function useQuestionnaire() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AskResult | null>(null);

  const ask = useCallback(async (questionnaire: string, period: string) => {
    setBusy(true);
    setResult(null);
    setResult(await runAsk(requestAnswers, { questionnaire, period }));
    setBusy(false);
  }, []);

  return { ask, busy, result };
}
