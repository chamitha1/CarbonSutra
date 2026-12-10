import type { ReportData } from "@/types/api";
import { tidy } from "./tidy";

/** Totals-only paragraph for when G3 fails the number check. Built from the same totals, no model. */
export function fallbackNarrative(report: ReportData): string {
  const { totals, period, company } = report;
  return (
    `For the reporting period ${period.start} to ${period.end}, ${company.name} recorded total ` +
    `Scope 1 and 2 emissions of ${tidy(totals.total)} tCO2e: ${tidy(totals.scope1)} tCO2e from direct fuel use ` +
    `(Scope 1) and ${tidy(totals.scope2)} tCO2e from purchased grid electricity (Scope 2).`
  );
}
