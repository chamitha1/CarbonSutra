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
