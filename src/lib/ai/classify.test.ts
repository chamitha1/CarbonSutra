import { describe, expect, it } from "vitest";
import { acceptClassification, classifyExtraction, type ClassifyDeps } from "./classify";
import type { Extraction } from "@/types/api";

describe("acceptClassification", () => {
  it("accepts a factor id from the fixed enum", () => {
    const r = acceptClassification({ factorId: "LK_GRID_AVG", reason: "CEB bill in kWh" });
    expect(r).toEqual({ factorId: "LK_GRID_AVG", reason: "CEB bill in kWh" });
  });

  it("accepts unclassifiable", () => {
    const r = acceptClassification({ factorId: "unclassifiable", reason: "Not an emissions document" });
    expect(r.factorId).toBe("unclassifiable");
  });

  it("an id outside the enum becomes unclassifiable, never accepted", () => {
    const r = acceptClassification({ factorId: "MADE_UP_FACTOR", reason: "x" });
    expect(r.factorId).toBe("unclassifiable");
    expect(r.reason).toMatch(/review/i);
  });

  it.each([null, "LK_GRID_AVG", { factorId: "LK_GRID_AVG" }, { factorId: "LK_GRID_AVG", reason: "" }])(
    "malformed output %j becomes unclassifiable",
    (raw) => {
      expect(acceptClassification(raw).factorId).toBe("unclassifiable");
    },
  );
});

describe("classifyExtraction", () => {
  const extraction = { id: "e1", fields: {} } as unknown as Extraction;
  const deps = (over: Partial<ClassifyDeps> = {}): ClassifyDeps => ({
    getExtraction: async (_c, id) => (id === "e1" ? extraction : null),
    callModel: async () => ({ factorId: "IPCC_LPG_STATIONARY", reason: "LPG in kg" }),
    ...over,
  });

  it("returns the accepted suggestion", async () => {
    expect(await classifyExtraction(deps(), "c1", "e1")).toEqual({
      kind: "classification",
      classification: { factorId: "IPCC_LPG_STATIONARY", reason: "LPG in kg" },
    });
  });

  it("reports a missing extraction as not_found", async () => {
    expect(await classifyExtraction(deps(), "c1", "nope")).toEqual({ kind: "not_found" });
  });

  it("a failing model call falls back to unclassifiable instead of throwing", async () => {
    const r = await classifyExtraction(deps({ callModel: async () => Promise.reject(new Error("429")) }), "c1", "e1");
    expect(r).toMatchObject({ kind: "classification", classification: { factorId: "unclassifiable" } });
  });
});
