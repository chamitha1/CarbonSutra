import { describe, expect, it } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import type { ReportData } from "@/types/api";
import { CATEGORY_SCOPE, CategorySchema } from "@/types/domain";
import { formatTco2e, toDashboard } from "./dashboard";

const report = (overrides: Partial<ReportData>): ReportData => ({ ...fixtureReport, ...overrides });

describe("toDashboard", () => {
  it("shows the server's totals as given, even when the parts do not add up", () => {
    // Deliberately inconsistent: the dashboard must never re-add Scope 1 + Scope 2.
    const dashboard = toDashboard(
      report({
        totals: { scope1: 1, scope2: 2, total: 5 },
        bySite: [{ siteId: "s1", siteName: "Galle Store", scope1: 0.1, scope2: 0.2, total: 0.9 }],
      }),
    );

    expect(dashboard.totals).toEqual({ scope1: 1, scope2: 2, total: 5 });
    expect(dashboard.sites).toEqual([
      { siteId: "s1", siteName: "Galle Store", scope1: 0.1, scope2: 0.2, total: 0.9 },
    ]);
  });

  it("names every category in plain words and keeps the server's figures", () => {
    const byCategory = CategorySchema.options.map((category, i) => ({
      category,
      scope: CATEGORY_SCOPE[category],
      quantity: i + 1,
      unit: "u",
      tCO2e: (i + 1) / 10,
    }));

    const rows = toDashboard(report({ byCategory })).categories;

    // Same wording as the review screen's factor picker.
    expect(rows.map((r) => r.label)).toEqual([
      "Grid electricity",
      "Diesel, generators",
      "Diesel, vehicles",
      "Petrol, vehicles",
      "LPG, cooking and heating",
    ]);
    expect(rows[0]).toEqual({
      category: "grid_electricity",
      label: "Grid electricity",
      scope: 2,
      quantity: 1,
      unit: "u",
      tCO2e: 0.1,
    });
  });

  it("marks a period with no confirmed activities as empty, still listing its data gaps", () => {
    const gaps = ["Colombo HQ: no electricity bills uploaded for the period."];

    const empty = toDashboard(report({ activityCount: 0, missingData: gaps }));
    const withData = toDashboard(report({ activityCount: 3, missingData: [] }));

    expect(empty.isEmpty).toBe(true);
    expect(empty.gaps).toEqual(gaps);
    expect(withData.isEmpty).toBe(false);
    expect(withData.gaps).toEqual([]);
  });
});

describe("formatTco2e", () => {
  it("shows up to three decimals with thousands separators", () => {
    expect(formatTco2e(1.18275)).toBe("1.183");
    expect(formatTco2e(0.54)).toBe("0.54");
    expect(formatTco2e(1234.5)).toBe("1,234.5");
    expect(formatTco2e(0)).toBe("0");
  });

  it("never shows a non-zero amount as 0", () => {
    expect(formatTco2e(0.0004)).toBe("<0.001");
  });
});
