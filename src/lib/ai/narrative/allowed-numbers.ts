import type { ReportData } from "@/types/api";
import { extractFigures } from "./check-numbers";

/**
 * Every figure a narrative may legitimately contain: the computed totals and breakdowns, the
 * site and category counts, and any figures in the data-gap notes. Dates, scope labels and names
 * are not allowed as bare numbers; they are removed by stripKnownPhrases instead.
 */
export function allowedNumbersFor(report: ReportData): number[] {
  const { totals, bySite, byCategory, activityCount, missingData } = report;
  return [
    totals.scope1,
    totals.scope2,
    totals.total,
    ...bySite.flatMap((s) => [s.scope1, s.scope2, s.total]),
    ...byCategory.flatMap((c) => [c.quantity, c.tCO2e]),
    activityCount,
    bySite.length,
    byCategory.length,
    ...missingData.flatMap((note) => extractFigures(note).map((f) => f.value)),
  ];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Blanks out the phrases whose digits are not claims: the period as ISO dates, "Scope 1/2" labels,
 * and the company and site names. What remains is checked against allowedNumbersFor.
 */
export function stripKnownPhrases(text: string, report: ReportData): string {
  const known = [report.period.start, report.period.end, report.company.name, ...report.bySite.map((s) => s.siteName)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escape);
  const pattern = new RegExp(`\\bScope [12]\\b|${known.join("|")}`, "gi");
  return text.replace(pattern, (m) => " ".repeat(m.length));
}
