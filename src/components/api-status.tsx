"use client";
/**
 * Small signed-in check against the API: calls GET /api/ledger through apiFetch (which sends
 * the Firebase ID token as a bearer token) and shows whether the server accepted it.
 * The dashboard ticket (A6) replaces this with real totals.
 */
import { useEffect, useState } from "react";
import { ApiRequestError, apiFetch } from "@/components/auth/api";
import type { LedgerResponse } from "@/types/api";

type Status = { state: "checking" } | { state: "ok"; rows: number } | { state: "error"; message: string };

export function ApiStatus() {
  const [status, setStatus] = useState<Status>({ state: "checking" });

  useEffect(() => {
    let cancelled = false;
    apiFetch<LedgerResponse>("/api/ledger")
      .then((res) => !cancelled && setStatus({ state: "ok", rows: res.rows.length }))
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof ApiRequestError ? `${err.status}: ${err.message}` : "Network error";
        setStatus({ state: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <p className="text-sm" role="status">
      API: {status.state === "checking" && <span className="text-muted-foreground">checking…</span>}
      {status.state === "ok" && <span className="text-green-700">connected, {status.rows} ledger rows</span>}
      {status.state === "error" && <span className="text-destructive">{status.message}</span>}
    </p>
  );
}
