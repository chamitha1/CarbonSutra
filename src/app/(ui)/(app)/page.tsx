"use client";

import { DashboardView } from "@/components/dashboard/dashboard-view";
import { useReport } from "@/components/dashboard/use-report";

/** Where the company's emissions stand for the reporting period, from GET /api/report/[period]. */
export default function DashboardPage() {
  const report = useReport();

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>

      {report.status === "loading" && (
        <p className="text-muted-foreground text-sm">Loading your emissions…</p>
      )}
      {report.status === "error" && (
        <div role="alert" className="flex flex-col gap-1 text-sm">
          <p className="text-destructive">Could not load your dashboard. Please refresh.</p>
          <p className="text-muted-foreground">{report.error.message}</p>
        </div>
      )}
      {report.status === "ready" && <DashboardView report={report.data} />}
    </section>
  );
}
