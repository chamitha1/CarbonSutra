/**
 * Pure display model for the report page (no React, no fetching), so it can be unit-tested.
 * Every number comes from the API untouched; this only formats it (the AI never calculates).
 */
import { CATEGORY_LABEL, formatPeriod } from "@/components/ledger/ledger";
import type { NarrativeResponse, ReportData } from "@/types/api";

export type ReportView = {
  companyName: string;
  periodLabel: string;
  /** tCO2e, formatted for display. */
  totals: { scope1: string; scope2: string; total: string };
  bySite: { siteName: string; scope1: string; scope2: string; total: string }[];
  byCategory: { label: string; scope: string; quantity: string; tCO2e: string }[];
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
    bySite: report.bySite.map((s) => ({
      siteName: s.siteName,
      scope1: formatTonnes(s.scope1),
      scope2: formatTonnes(s.scope2),
      total: formatTonnes(s.total),
    })),
    byCategory: report.byCategory.map((c) => ({
      label: CATEGORY_LABEL[c.category],
      scope: `Scope ${c.scope}`,
      quantity: `${c.quantity.toLocaleString("en-GB")} ${c.unit}`,
      tCO2e: formatTonnes(c.tCO2e),
    })),
  };
}
