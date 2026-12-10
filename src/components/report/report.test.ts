import { describe, expect, it } from "vitest";
import { fixtureFactors, fixtureReport } from "@/lib/fixtures";
import type { NarrativeResponse, ReportData } from "@/types/api";
import { toReportView } from "./report";

const report = (overrides: Partial<ReportData> = {}): ReportData => ({ ...fixtureReport, ...overrides });

describe("toReportView: header", () => {
  it("shows the company name and the financial-year period", () => {
    const view = toReportView(report(), null);
    expect(view.companyName).toBe("Ceylon Demo Textiles (Pvt) Ltd");
    expect(view.periodLabel).toBe("1 Apr 2025 – 31 Mar 2026");
  });
});

describe("toReportView: breakdowns", () => {
  it("lists sites with formatted tCO2e per scope, keeping a zero scope visible", () => {
    const view = toReportView(
      report({
        bySite: [
          { siteId: "a", siteName: "Colombo HQ", scope1: 1200.5, scope2: 0, total: 1200.5 },
          { siteId: "b", siteName: "Kandy Factory", scope1: 0.5, scope2: 2.25, total: 2.75 },
        ],
      }),
      null,
    );
    expect(view.bySite).toEqual([
      { siteName: "Colombo HQ", scope1: "1,200.5", scope2: "0", total: "1,200.5" },
      { siteName: "Kandy Factory", scope1: "0.5", scope2: "2.25", total: "2.75" },
    ]);
  });

  it("labels categories with their scope and quantity with its unit", () => {
    const view = toReportView(
      report({
        byCategory: [
          { category: "diesel_stationary", scope: 1, quantity: 1200.5, unit: "L", tCO2e: 3.2 },
          { category: "grid_electricity", scope: 2, quantity: 1250, unit: "kWh", tCO2e: 0.5 },
        ],
      }),
      null,
    );
    expect(view.byCategory).toEqual([
      { label: "Diesel (stationary)", scope: "Scope 1", quantity: "1,200.5 L", tCO2e: "3.2" },
      { label: "Grid electricity", scope: "Scope 2", quantity: "1,250 kWh", tCO2e: "0.5" },
    ]);
  });
});

describe("toReportView: totals", () => {
  it("formats thousands with en-GB separators and drops trailing zeros", () => {
    const view = toReportView(report({ totals: { scope1: 1234.5, scope2: 0.5, total: 1235 } }), null);
    expect(view.totals).toEqual({ scope1: "1,234.5", scope2: "0.5", total: "1,235" });
  });

  it("rounds to at most 4 decimals", () => {
    const view = toReportView(report({ totals: { scope1: 0.12345678, scope2: 0, total: 0.12345678 } }), null);
    expect(view.totals).toEqual({ scope1: "0.1235", scope2: "0", total: "0.1235" });
  });
});

describe("toReportView: factor sources", () => {
  const grid = {
    ...fixtureFactors[0],
    id: "LK_GRID_AVG" as const,
    version: "2023.1",
    value: 0.4242,
    unit: "tCO2/MWh",
    basis: "location-based grid average",
    year: 2023,
    gwpSet: "n/a" as const,
    sourceTitle: "SLSEA Energy Balance 2023",
    sourceUrl: "https://example.org/energy-balance.pdf",
    sourceLocator: "Table 4.2, p. 31",
  };

  it("lists each factor with its value, unit, version and full citation", () => {
    const view = toReportView(report({ factorsUsed: [grid] }), null);
    expect(view.factors).toEqual([
      {
        id: "LK_GRID_AVG",
        version: "2023.1",
        value: "0.4242 tCO2/MWh",
        basis: "location-based grid average",
        year: 2023,
        gwpSet: "n/a",
        source: {
          title: "SLSEA Energy Balance 2023",
          url: "https://example.org/energy-balance.pdf",
          locator: "Table 4.2, p. 31",
        },
      },
    ]);
  });

  it("refuses to build a report with a factor that has no source locator", () => {
    expect(() => toReportView(report({ factorsUsed: [{ ...grid, sourceLocator: "  " }] }), null)).toThrow(
      /LK_GRID_AVG.*sourceLocator/,
    );
  });
});

describe("toReportView: narrative", () => {
  const totals = { scope1: 3.2, scope2: 0.5, total: 3.7 };
  const narrative = (source: NarrativeResponse["source"]): NarrativeResponse => ({
    paragraph: "Drafted paragraph.",
    source,
    totals,
  });

  it("shows the Gemini paragraph as the full narrative", () => {
    const view = toReportView(report({ totals }), narrative("gemini"));
    expect(view.narrative).toEqual({ text: "Drafted paragraph.", isTotalsOnly: false });
  });

  it("marks a fallback paragraph as the totals-only version", () => {
    const view = toReportView(report({ totals }), narrative("fallback"));
    expect(view.narrative).toEqual({ text: "Drafted paragraph.", isTotalsOnly: true });
  });

  it("builds a totals-only paragraph from the report when there is no narrative", () => {
    const view = toReportView(report({ totals }), null);
    expect(view.narrative.isTotalsOnly).toBe(true);
    expect(view.narrative.text).toContain("3.7 tCO2e");
    expect(view.narrative.text).toContain("3.2 tCO2e");
    expect(view.narrative.text).toContain("0.5 tCO2e");
  });
});

describe("toReportView: methodology and disclosure", () => {
  it("states that emissions were computed by deterministic code, not AI", () => {
    const { deterministicStatement } = toReportView(report(), null);
    expect(deterministicStatement).toMatch(/computed by deterministic code/);
    expect(deterministicStatement).toMatch(/not by AI/);
  });

  it("passes methodology and data gaps through, and an empty gap list stays empty", () => {
    const gaps = toReportView(report({ methodology: "GHG Protocol.", missingData: ["Kandy: no bills."] }), null);
    expect(gaps.methodology).toBe("GHG Protocol.");
    expect(gaps.missingData).toEqual(["Kandy: no bills."]);
    expect(toReportView(report({ missingData: [] }), null).missingData).toEqual([]);
  });

  it("shows when the report was generated in Sri Lanka time", () => {
    const view = toReportView(report({ generatedAt: "2026-03-31T10:00:00Z" }), null);
    expect(view.generatedAtLabel).toBe("31 Mar 2026, 15:30");
  });
});
