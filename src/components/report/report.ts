/**
 * Pure display model for the report page (no React, no fetching), so it can be unit-tested.
 * Every number comes from the API untouched; this only formats it (the AI never calculates).
 */
import { formatPeriod } from "@/components/ledger/ledger";
import type { NarrativeResponse, ReportData } from "@/types/api";

export type ReportView = {
  companyName: string;
  periodLabel: string;
  /** tCO2e, formatted for display. */
  totals: { scope1: string; scope2: string; total: string };
};

const formatTonnes = (value: number) => value.toLocaleString("en-GB", { maximumFractionDigits: 4 });

// `narrative` is unused until the narrative slice.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function toReportView(report: ReportData, narrative: NarrativeResponse | null): ReportView {
  return {
    companyName: report.company.name,
    periodLabel: formatPeriod(report.period.start, report.period.end),
    totals: {
      scope1: formatTonnes(report.totals.scope1),
      scope2: formatTonnes(report.totals.scope2),
      total: formatTonnes(report.totals.total),
    },
  };
}
