import type { ReportData } from "@/types/api";
import { extractFigures } from "./check-numbers";
import { tidy } from "./tidy";

/**
 * Every figure a narrative may legitimately contain: the computed totals and breakdowns, the
 * site and category counts, and any figures in the data-gap notes. Dates, scope labels and names
 * are not allowed as bare numbers; they are removed by stripKnownPhrases instead.
 */
export function allowedNumbersFor(report: ReportData): number[] {
  const { totals, bySite, byCategory, activityCount, missingData } = report;
  const values = [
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
  // The prompt shows the model tidied values, so a faithful copy of either form is allowed.
  return values.flatMap((v) => [v, tidy(v)]);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Blanks out the phrases whose digits are not claims: the period as ISO dates, "Scope 1", "Scope 1 and 2" labels,
 * and the company and site names. What remains is checked against allowedNumbersFor.
 */
export function stripKnownPhrases(text: string, report: ReportData): string {
  const known = [report.period.start, report.period.end, report.company.name, ...report.bySite.map((s) => s.siteName)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escape);
  const names = known.map((k) => `(?<![\\p{L}\\p{Nd}])${k}(?![\\p{L}\\p{Nd}])`);
  const label = String.raw`\bScopes? [12](?:\s*(?:and|&|,|-|to)\s*[12])*\b`;
  const pattern = new RegExp([label, ...names].join("|"), "giu");
  return text.replace(pattern, (m) => " ".repeat(m.length));
}
