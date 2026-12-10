"use client";
/**
 * The report for the company's reporting period (GET /api/report/<period>) and its G3 narrative
 * (POST /api/narrative, fired on mount). A narrative failure never blocks the report: the page
 * falls back to the totals-only version and offers a retry.
 */
import { useEffect, useState } from "react";
import { apiFetch } from "@/components/auth/api";
import { useCompany } from "@/components/company/use-company";
import type { Loadable } from "@/components/loadable";
import type { NarrativeResponse, ReportData } from "@/types/api";
import { periodId } from "@/types/domain";

export type NarrativeState = Loadable<NarrativeResponse>;

const toError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)));

/** Result tagged with the request key it answers, so a stale or missing result reads as "loading". */
function useKeyed<T>(key: string | null, load: () => Promise<T>): Loadable<T> {
  const [settled, setSettled] = useState<{ key: string; state: Loadable<T> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    load()
      .then((data) => !cancelled && setSettled({ key, state: { status: "ready", data } }))
      .catch((e: unknown) => !cancelled && setSettled({ key, state: { status: "error", error: toError(e) } }));
    return () => {
      cancelled = true;
    };
    // `load` is rebuilt every render from `key`; the key is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return settled && settled.key === key ? settled.state : { status: "loading" };
}

export function useReport(): {
  report: Loadable<ReportData>;
  narrative: NarrativeState;
  retryNarrative: () => void;
} {
  const company = useCompany();
  const [attempt, setAttempt] = useState(0);
  const period = company.status === "ready" && company.data ? periodId(company.data.reportingPeriod) : null;

  const report = useKeyed(period, () => apiFetch<ReportData>(`/api/report/${period}`));
  const narrative = useKeyed(period && `${period}#${attempt}`, () =>
    apiFetch<NarrativeResponse>("/api/narrative", { method: "POST", body: JSON.stringify({ period }) }),
  );

  if (company.status === "error") return { report: company, narrative, retryNarrative: () => {} };
  return { report, narrative, retryNarrative: () => setAttempt((n) => n + 1) };
}
