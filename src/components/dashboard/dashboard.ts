/**
 * What the dashboard shows, shaped from GET /api/report/[period]. Every number comes from the
 * server as-is: nothing here adds, splits or derives tCO2e (the engine is the only place emissions
 * are calculated, ADR 0001).
 */
import type { ReportData, ReportTotals } from "@/types/api";
import type { Category } from "@/types/domain";

/** Matches the wording of FACTOR_LABEL on the review screen. */
const CATEGORY_LABEL: Record<Category, string> = {
  grid_electricity: "Grid electricity",
  diesel_stationary: "Diesel, generators",
  diesel_mobile: "Diesel, vehicles",
  petrol_mobile: "Petrol, vehicles",
  lpg_stationary: "LPG, cooking and heating",
};

export type CategoryRow = ReportData["byCategory"][number] & { label: string };

export type Dashboard = {
  totals: ReportTotals;
  sites: ReportData["bySite"];
  categories: CategoryRow[];
  /** Known data gaps, e.g. a site with no electricity bill for some months. */
  gaps: string[];
  /** No confirmed activities in the period yet. */
  isEmpty: boolean;
};

export function toDashboard(report: ReportData): Dashboard {
  return {
    totals: report.totals,
    sites: report.bySite,
    categories: report.byCategory.map((row) => ({ ...row, label: CATEGORY_LABEL[row.category] })),
    gaps: report.missingData,
    isEmpty: report.activityCount === 0,
  };
}

const TCO2E_FORMAT = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 });

/**
 * Display only: rounds a server tCO2e value for reading; the unrounded value stays in the data.
 * A non-zero amount that rounds to 0 reads "<0.001", so it never looks like no emissions.
 */
export function formatTco2e(value: number): string {
  const text = TCO2E_FORMAT.format(value);
  return text === "0" && value !== 0 ? "<0.001" : text;
}
