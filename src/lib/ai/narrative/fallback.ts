import type { ReportData } from "@/types/api";

// Totals are sums of floats; print them without noise (0.30000000000000004 -> 0.3).
const fmt = (n: number) => String(Number(n.toFixed(6)));

/** Totals-only paragraph for when G3 fails the number check. Built from the same totals, no model. */
export function fallbackNarrative(report: ReportData): string {
  const { totals, period, company } = report;
  return (
    `For the reporting period ${period.start} to ${period.end}, ${company.name} recorded total ` +
    `Scope 1 and 2 emissions of ${fmt(totals.total)} tCO2e: ${fmt(totals.scope1)} tCO2e from direct fuel use ` +
    `(Scope 1) and ${fmt(totals.scope2)} tCO2e from purchased grid electricity (Scope 2).`
  );
}
