import { describe, expect, it } from "vitest";
import { loadLedger, loadReport, type ReportDeps } from "./load";
import { SEED_FACTORS } from "@/lib/engine/factors";
import { fixtureActivities, fixtureCompany, fixtureDocuments, fixtureSites } from "@/lib/fixtures";

const factors = SEED_FACTORS;
// Fixture activities pin factorVersion "fixture"; re-pin them to seeded versions for the join.
const activities = fixtureActivities.map((a) => ({
  ...a,
  factorVersion: factors.find((f) => f.id === a.factorId)!.version,
}));

const deps = (over: Partial<ReportDeps> = {}): ReportDeps => ({
  getCompany: async (id) => (id === fixtureCompany.id ? fixtureCompany : null),
  listSites: async () => fixtureSites,
  listActivities: async () => activities,
  listDocuments: async () => fixtureDocuments,
  listFactors: async () => factors,
  now: () => "2026-12-10T00:00:00.000Z",
  ...over,
});

const period = fixtureCompany.reportingPeriod;

describe("loadLedger", () => {
  it("joins site name, source file name and factor citation onto each row", async () => {
    const out = await loadLedger(deps(), fixtureCompany.id, period);
    if (out.kind !== "ledger") throw new Error("expected ledger");
    expect(out.ledger.period).toEqual(period);
    const row = out.ledger.rows.find((r) => r.id === "act-ceb-apr")!;
    expect(row.siteName).toBe("Colombo HQ");
    expect(row.sourceFileName).toBe("ceb-apr-2025.jpg");
    const grid = factors.find((f) => f.id === "LK_GRID_AVG")!;
    expect(row.factorSourceTitle).toBe(grid.sourceTitle);
    expect(row.factorSourceUrl).toBe(grid.sourceUrl);
    expect(row.tCO2e).toBe(0.53025);
  });

  it("gives a null file name to a manual entry without a document", async () => {
    const manual = { ...activities[0], id: "m", sourceDocumentId: null };
    const out = await loadLedger(deps({ listActivities: async () => [manual] }), fixtureCompany.id, period);
    if (out.kind !== "ledger") throw new Error("expected ledger");
    expect(out.ledger.rows[0].sourceFileName).toBeNull();
  });

  it("returns only rows in the period, oldest first", async () => {
    const early = { ...activities[0], id: "early", periodStart: "2025-04-02", periodEnd: "2025-04-02" };
    const outside = { ...activities[0], id: "out", periodStart: "2024-01-01", periodEnd: "2024-01-31" };
    const out = await loadLedger(
      deps({ listActivities: async () => [activities[2], outside, early, activities[0]] }),
      fixtureCompany.id,
      period,
    );
    if (out.kind !== "ledger") throw new Error("expected ledger");
    expect(out.ledger.rows.map((r) => r.id)).toEqual(["act-ceb-apr", "early", "act-lpg-apr"]);
  });

  it("defaults to the company's reporting period", async () => {
    const out = await loadLedger(deps(), fixtureCompany.id, null);
    if (out.kind !== "ledger") throw new Error("expected ledger");
    expect(out.ledger.period).toEqual(period);
    expect(out.ledger.rows).toHaveLength(3);
  });

  it("is not found for a company that does not exist", async () => {
    expect(await loadLedger(deps(), "nobody", period)).toEqual({ kind: "not_found", error: "Company not found" });
  });

  it("rejects a period that ends before it starts", async () => {
    const out = await loadLedger(deps(), fixtureCompany.id, { start: "2026-03-31", end: "2025-04-01" });
    expect(out).toMatchObject({ kind: "invalid" });
  });

  it("fails loudly when a row pins a factor version that is not seeded", async () => {
    const bad = { ...activities[0], factorVersion: "0.0" };
    await expect(
      loadLedger(deps({ listActivities: async () => [bad] }), fixtureCompany.id, period),
    ).rejects.toThrow(/LK_GRID_AVG@0\.0/);
  });
});

describe("loadReport", () => {
  it("returns the builder's output for the period", async () => {
    const out = await loadReport(deps(), fixtureCompany.id, period);
    if (out.kind !== "report") throw new Error("expected report");
    expect(out.report.company).toEqual({ id: fixtureCompany.id, name: fixtureCompany.name });
    expect(out.report.totals).toEqual({ scope1: 0.6525, scope2: 0.53025, total: 1.18275 });
    expect(out.report.generatedAt).toBe("2026-12-10T00:00:00.000Z");
  });

  it("is not found for a company that does not exist", async () => {
    expect(await loadReport(deps(), "nobody", period)).toMatchObject({ kind: "not_found" });
  });
});
