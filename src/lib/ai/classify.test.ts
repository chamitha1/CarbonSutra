import { describe, expect, it } from "vitest";
import { acceptClassification } from "./classify";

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
