/**
 * Pure display model for the report page (no React, no fetching), so it can be unit-tested.
 * Every number comes from the API untouched; this only formats it (the AI never calculates).
 */
import { formatDateTime } from "@/components/documents/documents";
import { fallbackNarrative } from "@/lib/ai/narrative/fallback";
import { CATEGORY_LABEL, formatPeriod } from "@/components/ledger/ledger";
import type { NarrativeResponse, ReportData } from "@/types/api";
import type { EmissionFactor } from "@/types/domain";

export type ReportView = {
  companyName: string;
  periodLabel: string;
  /** tCO2e, formatted for display. */
  totals: { scope1: string; scope2: string; total: string };
  bySite: { siteName: string; scope1: string; scope2: string; total: string }[];
  byCategory: { label: string; scope: string; quantity: string; tCO2e: string }[];
  /** Totals-only when the paragraph is the template fallback, or when no narrative is available. */
  narrative: { text: string; isTotalsOnly: boolean };
  deterministicStatement: string;
  methodology: string;
  missingData: string[];
  generatedAtLabel: string;
  factors: {
    id: string;
    version: string;
    value: string;
    basis: string;
    year: number;
    gwpSet: string;
    source: { title: string; url: string; locator: string };
  }[];
};

const DETERMINISTIC_STATEMENT =
  "Emissions in this report were computed by deterministic code (activity quantity × cited emission factor), " +
  "not by AI. AI was used only to read source documents and to draft the narrative text.";

const formatTonnes = (value: number) => value.toLocaleString("en-GB", { maximumFractionDigits: 4 });

/** No emission factor is shown without a citation: a blank locator fails loudly. */
function toFactorView(f: EmissionFactor): ReportView["factors"][number] {
  if (!f.sourceLocator.trim()) throw new Error(`Factor ${f.id}@${f.version} has no sourceLocator`);
  return {
    id: f.id,
    version: f.version,
    value: `${f.value.toLocaleString("en-GB", { maximumFractionDigits: 6 })} ${f.unit}`,
    basis: f.basis,
    year: f.year,
    gwpSet: f.gwpSet,
    source: { title: f.sourceTitle, url: f.sourceUrl, locator: f.sourceLocator },
  };
}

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
    narrative: narrative
      ? { text: narrative.paragraph, isTotalsOnly: narrative.source === "fallback" }
      : { text: fallbackNarrative(report), isTotalsOnly: true },
    factors: report.factorsUsed.map(toFactorView),
    deterministicStatement: DETERMINISTIC_STATEMENT,
    methodology: report.methodology,
    missingData: report.missingData,
    generatedAtLabel: formatDateTime(report.generatedAt),
  };
}
