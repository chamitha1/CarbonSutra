import { describe, expect, it } from "vitest";
import {
  CATEGORY_SCOPE,
  EmissionFactorSchema,
  FACTOR_CATEGORY,
  FactorIdSchema,
  factorDocId,
} from "@/types/domain";
import { SEED_FACTORS, seedFactors } from "./factors";

const byId = (id: string) => SEED_FACTORS.find((f) => f.id === id)!;

describe("seed factors", () => {
  it("parse against the shared schema", () => {
    SEED_FACTORS.forEach((f) => expect(() => EmissionFactorSchema.parse(f)).not.toThrow());
  });

  it("cover every factor id exactly once", () => {
    const ids = SEED_FACTORS.map((f) => f.id).sort();
    expect(ids).toEqual([...FactorIdSchema.options].sort());
  });

  it("agree with the shared category and scope maps", () => {
    for (const f of SEED_FACTORS) {
      expect(f.category).toBe(FACTOR_CATEGORY[f.id]);
      expect(f.scope).toBe(CATEGORY_SCOPE[f.category]);
    }
  });

  it("carry a real citation and no fixture placeholder", () => {
    for (const f of SEED_FACTORS) {
      expect(f.sourceUrl).toMatch(/^https:\/\//);
      expect(f.sourceUrl).not.toContain("example.invalid");
      expect(f.sourceLocator.length).toBeGreaterThan(5);
      expect(f.sourceTitle).not.toMatch(/placeholder/i);
      expect(f.version).not.toBe("fixture");
    }
  });

  it("uses the SLSEA 2023 average grid factor, not a combined margin", () => {
    const g = byId("LK_GRID_AVG");
    expect(g.value).toBe(0.4242);
    expect(g.unit).toBe("tCO2/MWh");
    expect(g.gases).toEqual(["CO2"]);
    expect(g.gwpSet).toBe("n/a");
    expect(g.sourceLocator).toContain("Table 9.1");
    expect(g.sourceLocator).toContain("97");
    expect(g.basis.toLowerCase()).toContain("average");
  });

  it("uses DESNZ 2026 AR5 values for Scope 1", () => {
    expect(byId("IPCC_DIESEL_STATIONARY").value).toBe(2.66155);
    expect(byId("IPCC_DIESEL_MOBILE").value).toBe(2.66155);
    expect(byId("IPCC_PETROL_MOBILE").value).toBe(2.35372);
    expect(byId("IPCC_LPG_STATIONARY").value).toBe(2.93936);
    expect(byId("IPCC_LPG_STATIONARY").activityUnit).toBe("kg");
    for (const id of ["IPCC_DIESEL_STATIONARY", "IPCC_DIESEL_MOBILE", "IPCC_PETROL_MOBILE", "IPCC_LPG_STATIONARY"]) {
      const f = byId(id);
      expect(f.gwpSet).toBe("AR5");
      expect(f.gases).toEqual(["CO2", "CH4", "N2O"]);
      expect(f.year).toBe(2026);
    }
  });
});

describe("seedFactors", () => {
  it("writes each factor under FACTOR_ID@version, and is idempotent", async () => {
    const store = new Map<string, unknown>();
    const writer = { set: async (docId: string, data: unknown) => void store.set(docId, data) };
    await seedFactors(writer);
    await seedFactors(writer);
    expect(store.size).toBe(SEED_FACTORS.length);
    for (const f of SEED_FACTORS) expect(store.get(factorDocId(f))).toEqual(f);
  });

  it("refuses to write a factor that fails validation", async () => {
    const writer = { set: async () => {} };
    const bad = [{ ...SEED_FACTORS[0], sourceUrl: "not a url" }];
    await expect(seedFactors(writer, bad as never)).rejects.toThrow();
  });
});
