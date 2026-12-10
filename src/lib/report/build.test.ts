import { describe, expect, it } from "vitest";
import { buildReport, type ReportInput } from "./build";
import { SEED_FACTORS } from "@/lib/engine/factors";
import type { Activity, Site } from "@/types/domain";

const period = { start: "2025-04-01", end: "2025-06-30" }; // three months keeps the hand-work short
const sites: Site[] = [
  { id: "s1", companyId: "c1", name: "Colombo HQ" },
  { id: "s2", companyId: "c1", name: "Kandy Factory" },
];

const act = (over: Partial<Activity>): Activity => ({
  id: "a",
  companyId: "c1",
  siteId: "s1",
  sourceDocumentId: null,
  extractionId: null,
  category: "grid_electricity",
  scope: 2,
  periodStart: "2025-04-01",
  periodEnd: "2025-04-30",
  quantity: 1000,
  unit: "kWh",
  amountLkr: null,
  factorId: "LK_GRID_AVG",
  factorVersion: "2023.1",
  tCO2e: 0.5,
  classificationReason: null,
  entryMethod: "manual",
  confirmedBy: "u",
  confirmedAt: "2025-05-01T00:00:00.000Z",
  createdAt: "2025-05-01T00:00:00.000Z",
  ...over,
});

const input = (activities: Activity[]): ReportInput => ({
  company: { id: "c1", name: "Ceylon Demo" },
  period,
  sites,
  activities,
  factors: SEED_FACTORS,
  generatedAt: "2025-07-01T00:00:00.000Z",
});

// Hand-worked ledger:
//  Colombo electricity Apr 1,000 kWh = 0.5; May 2,000 kWh = 1.0; Jun 0.5 MWh = 500 kWh = 0.25
//  Kandy diesel (stationary) 100 L = 0.25; Kandy LPG 40 kg = 0.125
//  Scope 2 = 1.75, Scope 1 = 0.375, total 2.125
const ledger: Activity[] = [
  act({ id: "e1", quantity: 1000, tCO2e: 0.5 }),
  act({ id: "e2", periodStart: "2025-05-01", periodEnd: "2025-05-31", quantity: 2000, tCO2e: 1.0 }),
  act({ id: "e3", periodStart: "2025-06-01", periodEnd: "2025-06-30", quantity: 0.5, unit: "MWh", tCO2e: 0.25 }),
  act({
    id: "d1",
    siteId: "s2",
    category: "diesel_stationary",
    scope: 1,
    unit: "L",
    quantity: 100,
    tCO2e: 0.25,
    factorId: "IPCC_DIESEL_STATIONARY",
    factorVersion: "2026.1",
    periodStart: "2025-04-12",
    periodEnd: "2025-04-12",
  }),
  act({
    id: "g1",
    siteId: "s2",
    category: "lpg_stationary",
    scope: 1,
    unit: "kg",
    quantity: 40,
    tCO2e: 0.125,
    factorId: "IPCC_LPG_STATIONARY",
    factorVersion: "2026.1",
    periodStart: "2025-05-20",
    periodEnd: "2025-05-20",
  }),
];

describe("buildReport", () => {
  it("totals tCO2e by scope", () => {
    const { totals, activityCount } = buildReport(input(ledger));
    expect(totals).toEqual({ scope1: 0.375, scope2: 1.75, total: 2.125 });
    expect(activityCount).toBe(5);
  });

  it("totals by site, including a site with a single scope", () => {
    const { bySite } = buildReport(input(ledger));
    expect(bySite).toEqual([
      { siteId: "s1", siteName: "Colombo HQ", scope1: 0, scope2: 1.75, total: 1.75 },
      { siteId: "s2", siteName: "Kandy Factory", scope1: 0.375, scope2: 0, total: 0.375 },
    ]);
  });

  it("totals by category in a canonical unit (MWh folded into kWh)", () => {
    const { byCategory } = buildReport(input(ledger));
    expect(byCategory).toEqual([
      { category: "grid_electricity", scope: 2, quantity: 3500, unit: "kWh", tCO2e: 1.75 },
      { category: "diesel_stationary", scope: 1, quantity: 100, unit: "L", tCO2e: 0.25 },
      { category: "lpg_stationary", scope: 1, quantity: 40, unit: "kg", tCO2e: 0.125 },
    ]);
  });

  it("does not show floating-point noise in sums", () => {
    const { totals } = buildReport(input([act({ id: "x", tCO2e: 0.1 }), act({ id: "y", tCO2e: 0.2 })]));
    expect(totals.scope2).toBe(0.3);
  });

  it("lists only the factor versions actually used, with their citations", () => {
    const { factorsUsed } = buildReport(input(ledger));
    expect(factorsUsed.map((f) => `${f.id}@${f.version}`)).toEqual([
      "LK_GRID_AVG@2023.1",
      "IPCC_DIESEL_STATIONARY@2026.1",
      "IPCC_LPG_STATIONARY@2026.1",
    ]);
    expect(factorsUsed.every((f) => f.sourceUrl && f.sourceLocator)).toBe(true);
  });

  it("reports a factor version that is missing from the factor list instead of dropping it", () => {
    const withUnknown = [act({ id: "z", factorVersion: "1999.9" })];
    expect(() => buildReport(input(withUnknown))).toThrow(/LK_GRID_AVG@1999\.9/);
  });

  it("ignores activities outside the period", () => {
    const outside = act({ id: "o", periodStart: "2025-07-02", periodEnd: "2025-07-31", tCO2e: 9 });
    const before = act({ id: "b", periodStart: "2025-03-01", periodEnd: "2025-03-31", tCO2e: 9 });
    const report = buildReport(input([...ledger, outside, before]));
    expect(report.totals.total).toBe(2.125);
    expect(report.activityCount).toBe(5);
  });

  it("counts a bill that straddles the period start by where it starts", () => {
    // A billing month that begins before the period is not in it; one that begins inside is.
    const straddlesEnd = act({ id: "s", periodStart: "2025-06-15", periodEnd: "2025-07-14", tCO2e: 1 });
    const straddlesStart = act({ id: "t", periodStart: "2025-03-20", periodEnd: "2025-04-19", tCO2e: 4 });
    const report = buildReport(input([straddlesEnd, straddlesStart]));
    expect(report.totals.total).toBe(1);
  });

  it("flags a site with no electricity coverage for some months", () => {
    const { missingData } = buildReport(input(ledger));
    expect(missingData).toEqual(["Kandy Factory: no electricity bills uploaded for the period."]);
  });

  it("names the uncovered months when electricity is only partly covered", () => {
    const partial = ledger.filter((a) => a.id !== "e2"); // drop May
    const { missingData } = buildReport(input(partial));
    expect(missingData).toContain("Colombo HQ: no electricity bill covers May 2025.");
  });

  it("flags a site with no activities at all", () => {
    const { missingData } = buildReport(input(ledger.filter((a) => a.siteId === "s1")));
    expect(missingData).toContain("Kandy Factory: no activities recorded for the period.");
    expect(missingData).not.toContain("Kandy Factory: no electricity bills uploaded for the period.");
  });

  it("keeps the site breakdown adding up when an activity's site no longer exists", () => {
    const { bySite, totals } = buildReport(input([act({ id: "x", siteId: "gone", tCO2e: 0.5 })]));
    expect(bySite.find((s) => s.siteId === "gone")).toMatchObject({ scope2: 0.5, total: 0.5 });
    expect(bySite.reduce((n, s) => n + s.total, 0)).toBe(totals.total);
  });

  it("returns a zeroed report with data-gap notes for an empty ledger", () => {
    const report = buildReport(input([]));
    expect(report.totals).toEqual({ scope1: 0, scope2: 0, total: 0 });
    expect(report.bySite).toEqual([
      { siteId: "s1", siteName: "Colombo HQ", scope1: 0, scope2: 0, total: 0 },
      { siteId: "s2", siteName: "Kandy Factory", scope1: 0, scope2: 0, total: 0 },
    ]);
    expect(report.byCategory).toEqual([]);
    expect(report.missingData).toHaveLength(2);
  });

  it("carries company, period, timestamp and a methodology that names the factor sources", () => {
    const report = buildReport(input(ledger));
    expect(report.company).toEqual({ id: "c1", name: "Ceylon Demo" });
    expect(report.period).toEqual(period);
    expect(report.generatedAt).toBe("2025-07-01T00:00:00.000Z");
    expect(report.methodology).toMatch(/GHG Protocol/);
  });
});
