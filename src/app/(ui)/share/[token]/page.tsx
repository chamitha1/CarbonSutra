"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toReportView } from "@/components/report/report";
import { ReportDocument } from "@/components/report/report-document";
import { useSharedReport } from "@/components/share/use-shared-report";

/**
 * Public read-only report for a buyer. Outside the (app) group, so no sign-in and no app shell.
 * Shows the deterministic totals-only summary: no AI is called for a public visitor.
 */
export default function SharedReportPage() {
  // The token is only known at request time, so it streams in under Suspense (Cache Components).
  return (
    <Suspense fallback={<p className="text-muted-foreground px-4 py-8 text-sm">Loading the report…</p>}>
      <SharedReport />
    </Suspense>
  );
}

function SharedReport() {
  const { token } = useParams<{ token: string }>();
  const shared = useSharedReport(token);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
      <div className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 text-sm print:hidden">
        <p>Read-only report shared through CarbonSutra.</p>
        {shared.status === "ready" && (
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer aria-hidden />
            Print / Save as PDF
          </Button>
        )}
      </div>

      {shared.status === "loading" && <p className="text-muted-foreground text-sm">Loading the report…</p>}
      {shared.status === "not_found" && (
        <p role="alert" className="text-sm">
          This share link is not valid. It may have been revoked. Ask the company for a new link.
        </p>
      )}
      {shared.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load the report. Please refresh.
        </p>
      )}
      {shared.status === "ready" && <ReportDocument view={toReportView(shared.data, null)} />}
    </main>
  );
}
