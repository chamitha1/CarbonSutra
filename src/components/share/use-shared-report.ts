"use client";
/**
 * The public, read-only report behind a share token (GET /api/share/<token>). No sign-in, so no
 * auth header: a 404 means the link is wrong or has been revoked.
 */
import { useEffect, useState } from "react";
import { ApiRequestError, createApiFetch } from "@/components/auth/api-fetch";
import type { Loadable } from "@/components/loadable";
import type { SharedReportResponse } from "@/types/api";

const publicFetch = createApiFetch(async () => ({}));

export type SharedReportState = Loadable<SharedReportResponse> | { status: "not_found" };

export function useSharedReport(token: string): SharedReportState {
  const [settled, setSettled] = useState<{ token: string; state: SharedReportState } | null>(null);

  useEffect(() => {
    let cancelled = false;
    publicFetch<SharedReportResponse>(`/api/share/${encodeURIComponent(token)}`)
      .then((data) => !cancelled && setSettled({ token, state: { status: "ready", data } }))
      .catch((e: unknown) => {
        if (cancelled) return;
        const state: SharedReportState =
          e instanceof ApiRequestError && e.status === 404
            ? { status: "not_found" }
            : { status: "error", error: e instanceof Error ? e : new Error(String(e)) };
        setSettled({ token, state });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return settled && settled.token === token ? settled.state : { status: "loading" };
}
