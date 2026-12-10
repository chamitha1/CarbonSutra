"use client";
/** The signed-in user's ledger for the reporting period, from GET /api/ledger. */
import { useEffect, useState } from "react";
import { apiFetch } from "@/components/auth/api";
import type { Loadable } from "@/components/loadable";
import type { LedgerResponse } from "@/types/api";

export function useLedger(): Loadable<LedgerResponse> {
  const [state, setState] = useState<Loadable<LedgerResponse>>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    apiFetch<LedgerResponse>("/api/ledger")
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ status: "error", error: e instanceof Error ? e : new Error(String(e)) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
