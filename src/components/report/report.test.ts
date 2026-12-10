import { describe, expect, it } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import type { ReportData } from "@/types/api";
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
