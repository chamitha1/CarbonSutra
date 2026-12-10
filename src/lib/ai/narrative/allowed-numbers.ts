import type { ReportData } from "@/types/api";
import { extractFigures } from "./check-numbers";

/**
 * Every figure a narrative may legitimately contain: the computed totals and breakdowns,
 * the period's date parts, the scope numbers 1 and 2, and any digits in company/site names and the data-gap notes.
 */
export function allowedNumbersFor(report: ReportData): number[] {
  const { totals, bySite, byCategory, period, company, missingData } = report;
  const dateParts = [period.start, period.end].flatMap((d) => d.split("-").map(Number));
  const nameFigures = [company.name, ...bySite.map((s) => s.siteName), ...missingData].flatMap((n) =>
    extractFigures(n).map((f) => f.value),
  );
  return [
    totals.scope1,
    totals.scope2,
    totals.total,
    ...bySite.flatMap((s) => [s.scope1, s.scope2, s.total]),
    ...byCategory.flatMap((c) => [c.quantity, c.tCO2e]),
    report.activityCount,
    ...dateParts,
    1,
    2,
    ...nameFigures,
  ];
}
