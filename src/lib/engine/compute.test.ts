import { describe, expect, it } from "vitest";
import { SEED_FACTORS } from "./factors";
import { UnitMismatchError, computeEmissions } from "./compute";

const factor = (id: string) => {
  const found = SEED_FACTORS.find((f) => f.id === id);
  if (!found) throw new Error(`unknown factor id ${id}`);
  return found;
};

describe("computeEmissions", () => {
  it("1,000 kWh of grid electricity at 0.4242 tCO2/MWh is 0.4242 t", () => {
    const r = computeEmissions({ quantity: 1000, unit: "kWh", factor: factor("LK_GRID_AVG") });
    expect(r.tCO2e).toBeCloseTo(0.4242, 10);
  });

  it("normalises MWh against a per-MWh factor: 2.5 MWh = 1.0605 t", () => {
    expect(computeEmissions({ quantity: 2.5, unit: "MWh", factor: factor("LK_GRID_AVG") }).tCO2e).toBeCloseTo(1.0605, 10);
  });

  it("converts kgCO2e/L factors to tonnes: 100 L diesel = 266.155 kg = 0.266155 t", () => {
    expect(computeEmissions({ quantity: 100, unit: "L", factor: factor("IPCC_DIESEL_MOBILE") }).tCO2e).toBeCloseTo(0.266155, 10);
  });

  it("50 L petrol = 117.686 kg = 0.117686 t", () => {
    expect(computeEmissions({ quantity: 50, unit: "L", factor: factor("IPCC_PETROL_MOBILE") }).tCO2e).toBeCloseTo(0.117686, 10);
  });

  it("12.5 kg LPG = 36.742 kg = 0.036742 t", () => {
    expect(computeEmissions({ quantity: 12.5, unit: "kg", factor: factor("IPCC_LPG_STATIONARY") }).tCO2e).toBeCloseTo(0.036742, 10);
  });

  it("zero quantity gives zero emissions", () => {
    expect(computeEmissions({ quantity: 0, unit: "kWh", factor: factor("LK_GRID_AVG") }).tCO2e).toBe(0);
  });

  it("returns the factor id and version it used", () => {
    const f = factor("IPCC_DIESEL_STATIONARY");
    const r = computeEmissions({ quantity: 1, unit: "L", factor: f });
    expect(r.factorId).toBe("IPCC_DIESEL_STATIONARY");
    expect(r.factorVersion).toBe(f.version);
  });

  it.each([
    ["kWh", "IPCC_DIESEL_MOBILE"],
    ["kg", "IPCC_DIESEL_MOBILE"],
    ["L", "IPCC_LPG_STATIONARY"],
    ["kg", "LK_GRID_AVG"],
    ["L", "LK_GRID_AVG"],
    ["MWh", "IPCC_DIESEL_MOBILE"],
    ["MWh", "IPCC_LPG_STATIONARY"],
    ["kWh", "IPCC_LPG_STATIONARY"],
    ["kWh", "IPCC_PETROL_MOBILE"],
  ] as const)("rejects %s against %s with a clear error", (unit, id) => {
    const run = () => computeEmissions({ quantity: 10, unit, factor: factor(id) });
    expect(run).toThrow(UnitMismatchError);
    expect(run).toThrow(/does not fit factor/);
  });

  it("names the expected unit in the mismatch error", () => {
    expect(() => computeEmissions({ quantity: 1, unit: "kg", factor: factor("LK_GRID_AVG") })).toThrow(/expected a quantity in "MWh"/);
  });

  it.each([-1, NaN, Infinity])("rejects invalid quantity %s", (quantity) => {
    expect(() => computeEmissions({ quantity, unit: "kWh", factor: factor("LK_GRID_AVG") })).toThrow(RangeError);
  });
});
