"use client";
/**
 * The report for the company's reporting period, from GET /api/report/[period]. Every tCO2e figure
 * in it was computed server-side by the engine; the client only displays it. In local fixture mode
 * the route answers with the report fixture, so the same hook works before and after real data.
 */
import { useEffect, useState } from "react";
import type { ReportResponse } from "@/types/api";
import { periodId, type PeriodId } from "@/types/domain";
import { ApiRequestError, apiFetch } from "@/components/auth/api";
import { useCompany } from "@/components/company/use-company";
import type { Loadable } from "@/components/loadable";

export function useReport(): Loadable<ReportResponse> {
  const company = useCompany();
  // A string, so a company snapshot with the same period does not refetch.
  const id = company.status === "ready" && company.data ? periodId(company.data.reportingPeriod) : null;
  const [state, setState] = useState<{ key: PeriodId; value: Loadable<ReportResponse> } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    apiFetch<ReportResponse>(`/api/report/${encodeURIComponent(id)}`)
      .then((data) => {
        if (!cancelled) setState({ key: id, value: { status: "ready", data } });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ key: id, value: { status: "error", error: reportError(e) } });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (company.status === "error") return company;
  // No company yet: the setup gate is sending the user to /setup.
  if (!id) return { status: "loading" };
  return state?.key === id ? state.value : { status: "loading" };
}

/** The detail line under the page's "could not load" message. */
function reportError(e: unknown): Error {
  if (e instanceof ApiRequestError) return new Error(`${e.message} (HTTP ${e.status})`);
  return new Error("Network error");
}
