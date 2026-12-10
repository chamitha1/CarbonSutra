"use client";
/**
 * Create a read-only buyer link for the period's report (POST /api/share), copy it, and revoke it
 * (DELETE /api/share?token=…). The link lives only in this page's state: once revoked it stops working.
 */
import { useState } from "react";
import { Check, Copy, Link2, Link2Off } from "lucide-react";
import { apiFetch } from "@/components/auth/api";
import { Button } from "@/components/ui/button";
import type { CreateShareResponse, RevokeShareResponse } from "@/types/api";
import type { PeriodId } from "@/types/domain";

type State =
  | { status: "idle" }
  | { status: "busy"; link: CreateShareResponse | null }
  | { status: "shared"; link: CreateShareResponse }
  | { status: "revoked" };

export function SharePanel({ period }: { period: PeriodId | null }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create() {
    if (!period) return;
    setError(null);
    setState({ status: "busy", link: null });
    try {
      const link = await apiFetch<CreateShareResponse>("/api/share", {
        method: "POST",
        body: JSON.stringify({ period }),
      });
      setState({ status: "shared", link });
    } catch {
      setError("Could not create the share link. Please try again.");
      setState({ status: "idle" });
    }
  }

  async function revoke(link: CreateShareResponse) {
    setError(null);
    setState({ status: "busy", link });
    try {
      await apiFetch<RevokeShareResponse>(`/api/share?token=${encodeURIComponent(link.token)}`, { method: "DELETE" });
      setState({ status: "revoked" });
    } catch {
      setError("Could not revoke the link. Please try again.");
      setState({ status: "shared", link });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Select the link and copy it manually.");
    }
  }

  const link = state.status === "shared" || state.status === "busy" ? state.link : null;
  const busy = state.status === "busy";

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 print:hidden">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold tracking-tight">Share with a buyer</h2>
        <p className="text-muted-foreground text-sm">
          Anyone with the link can view this period&apos;s report, read-only and without signing in, until you
          revoke it.
        </p>
      </div>

      {link ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            readOnly
            aria-label="Share link"
            value={link.url}
            onFocus={(e) => e.currentTarget.select()}
            className="bg-muted min-w-0 flex-1 rounded-md border px-2.5 py-1.5 font-mono text-xs"
          />
          <Button type="button" variant="outline" size="sm" onClick={() => copy(link.url)} disabled={busy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => revoke(link)} disabled={busy}>
            <Link2Off aria-hidden />
            {busy ? "Revoking…" : "Revoke"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={create} disabled={!period || busy}>
            <Link2 aria-hidden />
            {busy ? "Creating…" : state.status === "revoked" ? "Create a new link" : "Create share link"}
          </Button>
          {state.status === "revoked" && (
            <p role="status" className="text-muted-foreground text-sm">
              Link revoked. It no longer opens the report.
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
