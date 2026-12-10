/**
 * Pure display helpers for the ledger table (no React, no fetching), so they can be unit-tested.
 */
import { formatDateTime } from "@/components/documents/documents";
import type { LedgerRow } from "@/types/api";
import type { Activity, Category, Period } from "@/types/domain";

type EntryMethod = Activity["entryMethod"];

export const CATEGORY_LABEL: Record<Category, string> = {
  grid_electricity: "Grid electricity",
  diesel_stationary: "Diesel (stationary)",
  diesel_mobile: "Diesel (vehicles)",
  petrol_mobile: "Petrol (vehicles)",
  lpg_stationary: "LPG (stationary)",
};

/** An ISO calendar date such as "2025-04-01" as "1 Apr 2025" (no time zone shift). */
const formatDate = (isoDate: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

export const formatPeriod = (start: string, end: string) =>
  start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;

export const auditCsvFileName = (period: Period) => `carbonsutra-audit-${period.start}_${period.end}.csv`;

export type LedgerDisplayRow = {
  id: string;
  period: string;
  siteName: string;
  category: string;
  scope: string; // "Scope 1" or "Scope 2"
  entryMethod: EntryMethod;
  quantity: string;
  tCO2e: string;
  factorLabel: string;
  factorSource: { title: string; url: string };
  /** The evidence for this row; null only for a manual entry without a document. */
  document: { id: string; label: string } | null;
  confirmedBy: string;
  confirmedAt: string;
};

export function toLedgerDisplayRows(rows: LedgerRow[]): LedgerDisplayRow[] {
  return rows.map((r) => ({
    id: r.id,
    period: formatPeriod(r.periodStart, r.periodEnd),
    siteName: r.siteName,
    category: CATEGORY_LABEL[r.category],
    scope: `Scope ${r.scope}`,
    entryMethod: r.entryMethod,
    quantity: `${r.quantity.toLocaleString("en-GB")} ${r.unit}`,
    tCO2e: r.tCO2e.toLocaleString("en-GB", { maximumFractionDigits: 4 }),
    factorLabel: `${r.factorId} · ${r.factorVersion}`,
    factorSource: { title: r.factorSourceTitle, url: r.factorSourceUrl },
    document: r.sourceDocumentId
      ? { id: r.sourceDocumentId, label: r.sourceFileName ?? "Source document" }
      : null,
    confirmedBy: r.confirmedBy,
    confirmedAt: formatDateTime(r.confirmedAt),
  }));
}
