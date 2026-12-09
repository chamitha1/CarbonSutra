/**
 * The five read-only tools the G4 questionnaire agent may call. Plain functions over a
 * report snapshot, so the ADK runner and the function-calling fallback share them.
 * Tools never write and never compute emissions: they return what the engine already stored.
 *
 * STUB: currently backed by fixtures. Person B implements in B8 (against B6's report data).
 */
import type { EmissionFactor, Period } from "@/types/domain";
import type { ReportData, ReportTotals } from "@/types/api";
import { fixtureReport } from "@/lib/fixtures";

export type ToolContext = { companyId: string; period: Period };

export type AgentTools = {
  getTotals(ctx: ToolContext): Promise<ReportTotals & { period: Period }>;
  getSiteBreakdown(ctx: ToolContext): Promise<ReportData["bySite"]>;
  getMethodology(ctx: ToolContext): Promise<{ methodology: string }>;
  listFactorSources(
    ctx: ToolContext,
  ): Promise<
    Pick<
      EmissionFactor,
      "id" | "version" | "value" | "unit" | "year" | "gwpSet" | "sourceTitle" | "sourceUrl" | "sourceLocator"
    >[]
  >;
  listMissingData(ctx: ToolContext): Promise<{ missing: string[] }>;
};

export const TOOL_DESCRIPTIONS: Record<keyof AgentTools, string> = {
  getTotals: "Total Scope 1, Scope 2 and combined emissions in tCO2e for the reporting period.",
  getSiteBreakdown: "Emissions in tCO2e per site for the reporting period.",
  getMethodology: "The calculation methodology and standards followed.",
  listFactorSources: "Emission factors used, with value, unit, year, GWP set and citation.",
  listMissingData: "Known data gaps. Use this before answering that data is unavailable.",
};

export const fixtureTools: AgentTools = {
  getTotals: async () => ({ ...fixtureReport.totals, period: fixtureReport.period }),
  getSiteBreakdown: async () => fixtureReport.bySite,
  getMethodology: async () => ({ methodology: fixtureReport.methodology }),
  listFactorSources: async () =>
    fixtureReport.factorsUsed.map(
      ({ id, version, value, unit, year, gwpSet, sourceTitle, sourceUrl, sourceLocator }) => ({
        id,
        version,
        value,
        unit,
        year,
        gwpSet,
        sourceTitle,
        sourceUrl,
        sourceLocator,
      }),
    ),
  listMissingData: async () => ({ missing: fixtureReport.missingData }),
};
