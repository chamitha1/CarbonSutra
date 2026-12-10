import { describe, expect, it } from "vitest";
import { buildReport, inPeriod } from "@/lib/report/build";
import { SEED_FACTORS } from "@/lib/engine/factors";
import { ActivitySchema, AuditEventSchema, CompanySchema, SiteSchema } from "@/types/domain";
import { DEMO_PERIOD, buildDemoData } from "./demo-data";

const NOW = "2026-12-10T10:00:00.000+05:30";
const demo = buildDemoData("uid-demo", NOW);

describe("buildDemoData", () => {
  it("produces records that parse against the domain schemas", () => {
    expect(CompanySchema.parse(demo.company).id).toBe("uid-demo");
    demo.sites.forEach((s) => SiteSchema.parse(s));
    demo.activities.forEach((a) => ActivitySchema.parse(a));
    demo.auditEvents.forEach((e) => AuditEventSchema.parse(e));
    expect(demo.sites).toHaveLength(3);
    expect(demo.activities).toHaveLength(42);
    expect(demo.auditEvents).toHaveLength(42);
  });

  it("keeps every activity inside the reporting period, or the ledger would hide it", () => {
    expect(demo.activities.every((a) => inPeriod(a, DEMO_PERIOD))).toBe(true);
  });

  it("covers every site and all five factor categories", () => {
    expect(new Set(demo.activities.map((a) => a.siteId))).toEqual(new Set(demo.sites.map((s) => s.id)));
    expect(new Set(demo.activities.map((a) => a.category)).size).toBe(5);
  });

  it("stores the seeded factor version on every row and uses unique ids", () => {
    for (const a of demo.activities) {
      const f = SEED_FACTORS.find((x) => x.id === a.factorId);
      expect(a.factorVersion).toBe(f?.version);
    }
    expect(new Set(demo.activities.map((a) => a.id)).size).toBe(demo.activities.length);
  });

  // Expected values worked by hand from the cited factors, not from the engine:
  //   grid:   (36,000 + 108,000) kWh = 144 MWh × 0.4242 tCO2/MWh        = 61.0848 t
  //   diesel: (2,000 + 1,200) L × 2.66155 kgCO2e/L ÷ 1000               = 8.51696 t
  //   petrol: 900 L × 2.35372 ÷ 1000                                    = 2.118348 t
  //   LPG:    300 kg × 2.93936 ÷ 1000                                   = 0.881808 t
  it("matches the hand-worked totals", () => {
    const report = buildReport({
      company: demo.company,
      period: DEMO_PERIOD,
      sites: demo.sites,
      activities: demo.activities,
      factors: SEED_FACTORS,
      generatedAt: NOW,
    });
    expect(report.totals.scope2).toBeCloseTo(61.0848, 6);
    expect(report.totals.scope1).toBeCloseTo(8.51696 + 2.118348 + 0.881808, 6);
    expect(report.totals.total).toBeCloseTo(72.601916, 6);
  });
});
