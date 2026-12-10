/**
 * The five read-only tools the G4 questionnaire agent may call. Plain functions over a
 * report snapshot (the output of the report builder), so the ADK runner and the
 * function-calling fallback share them. Tools never write and never compute emissions:
 * they return what the engine already stored.
 */
import type { EmissionFactor, Period } from "@/types/domain";
import type { ReportData, ReportTotals } from "@/types/api";

export type AgentTools = {
  getTotals(): Promise<ReportTotals & { period: Period }>;
  getSiteBreakdown(): Promise<ReportData["bySite"]>;
  getMethodology(): Promise<{ methodology: string }>;
  listFactorSources(): Promise<
    Pick<
      EmissionFactor,
      "id" | "version" | "value" | "unit" | "year" | "gwpSet" | "sourceTitle" | "sourceUrl" | "sourceLocator"
    >[]
  >;
  listMissingData(): Promise<{ missing: string[] }>;
};
export type ToolName = keyof AgentTools;

export const TOOL_NAMES = [
  "getTotals",
  "getSiteBreakdown",
  "getMethodology",
  "listFactorSources",
  "listMissingData",
] as const satisfies readonly ToolName[];

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  getTotals: "Total Scope 1, Scope 2 and combined emissions in tCO2e for the reporting period.",
  getSiteBreakdown: "Emissions in tCO2e per site for the reporting period.",
  getMethodology: "The calculation methodology and standards followed.",
  listFactorSources: "Emission factors used, with value, unit, year, GWP set and citation.",
  listMissingData: "Known data gaps. Use this before answering that data is unavailable.",
};

export function reportTools(report: ReportData): AgentTools {
  return {
    getTotals: async () => ({ ...report.totals, period: report.period }),
    getSiteBreakdown: async () => report.bySite,
    getMethodology: async () => ({ methodology: report.methodology }),
    listFactorSources: async () =>
      report.factorsUsed.map(({ id, version, value, unit, year, gwpSet, sourceTitle, sourceUrl, sourceLocator }) => ({
        id,
        version,
        value,
        unit,
        year,
        gwpSet,
        sourceTitle,
        sourceUrl,
        sourceLocator,
      })),
    listMissingData: async () => ({ missing: report.missingData }),
  };
}
