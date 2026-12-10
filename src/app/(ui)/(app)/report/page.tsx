"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toReportView } from "@/components/report/report";
import { ReportDocument } from "@/components/report/report-document";
import { useReport } from "@/components/report/use-report";
import { SharePanel } from "@/components/share/share-panel";
import { periodId } from "@/types/domain";

/** Disclosure-ready Scope 1 and 2 report. Everything outside the article is hidden when printing. */
export default function ReportPage() {
  const { report, narrative, retryNarrative } = useReport();
  const narrativeData = narrative.status === "ready" ? narrative.data : null;
  const period = report.status === "ready" ? periodId(report.data.period) : null;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Report</h1>
          <p className="text-muted-foreground max-w-2xl">
            The Scope 1 and 2 report for the period. Use Print to save it as an A4 PDF.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => window.print()}
          disabled={report.status !== "ready" || narrative.status === "loading"}
        >
          <Printer aria-hidden />
          Print / Save as PDF
        </Button>
      </div>

      <SharePanel period={period} />

      {report.status === "loading" && <p className="text-muted-foreground text-sm">Loading the report…</p>}
      {report.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load the report. Please refresh.
        </p>
      )}

      {report.status === "ready" && (
        <>
          {narrative.status === "loading" && (
            <p className="text-muted-foreground text-sm print:hidden">Drafting the narrative…</p>
          )}
          {narrative.status === "error" && (
            <p className="bg-muted flex flex-wrap items-center gap-3 rounded-lg p-3 text-sm print:hidden">
              The narrative could not be drafted, so this is the totals-only report.
              <Button type="button" variant="outline" size="sm" onClick={retryNarrative}>
                Retry
              </Button>
            </p>
          )}
          {narrativeData?.source === "fallback" && (
            <p className="bg-muted rounded-lg p-3 text-sm print:hidden">
              The drafted narrative did not pass the number check, so this is the totals-only report.
            </p>
          )}
          <ReportDocument view={toReportView(report.data, narrativeData)} />
        </>
      )}
    </section>
  );
}
