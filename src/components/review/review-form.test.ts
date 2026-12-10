import { describe, expect, it } from "vitest";
import { fixtureExtractions } from "@/lib/fixtures";
import type { Extraction } from "@/types/api";
import { emptyManualForm, formFromExtraction, validateReviewForm, type ReviewFormValues } from "./review-form";

const ceb = fixtureExtractions[0];

describe("formFromExtraction", () => {
  it("prefills the form from the extraction, the document's site and the suggested factor", () => {
    const form = formFromExtraction(ceb, "site-1", { factorId: "LK_GRID_AVG", reason: "CEB bill" });
    expect(form).toMatchObject({
      siteId: "site-1",
      periodStart: "2025-04-01",
      periodEnd: "2025-04-30",
      quantity: "1250",
      unit: "kWh",
      amountLkr: "68750",
      factorId: "LK_GRID_AVG",
      suggestion: { factorId: "LK_GRID_AVG", reason: "CEB bill" },
      entryMethod: "ai",
    });
  });

  it("flags fields the extraction marked, plus any read below the 0.8 threshold", () => {
    const e: Extraction = {
      ...ceb,
      lowConfidenceFields: ["supplier"],
      fields: { ...ceb.fields, quantity: { value: 1250, confidence: 0.79 }, unit: { value: "kWh", confidence: 0.8 } },
    };
    expect(formFromExtraction(e, "site-1", null).flagged.sort()).toEqual(["quantity", "supplier"]);
  });

  it("leaves the factor blank when classification is unclassifiable, and blanks fields the model could not read", () => {
    const e: Extraction = { ...ceb, fields: { ...ceb.fields, amountLkr: { value: null, confidence: 0.2 } } };
    const form = formFromExtraction(e, "site-1", { factorId: "unclassifiable", reason: "Unclear item" });
    expect(form.factorId).toBe("");
    expect(form.suggestion?.reason).toBe("Unclear item");
    expect(form.amountLkr).toBe("");
  });
});

describe("emptyManualForm", () => {
  it("starts blank, unflagged, with no suggestion, as manual entry", () => {
    expect(emptyManualForm("site-1")).toEqual({
      siteId: "site-1",
      factorId: "",
      periodStart: "",
      periodEnd: "",
      quantity: "",
      unit: "",
      amountLkr: "",
      suggestion: null,
      entryMethod: "manual",
      flagged: [],
    });
  });
});

const valid: ReviewFormValues = {
  ...emptyManualForm("site-1"),
  factorId: "LK_GRID_AVG",
  periodStart: "2025-04-01",
  periodEnd: "2025-04-30",
  quantity: "1250",
  unit: "kWh",
};

describe("validateReviewForm", () => {
  it("accepts a complete form; amount is optional", () => {
    expect(validateReviewForm(valid)).toEqual({});
  });

  it("requires site, factor, both dates, quantity and unit", () => {
    expect(Object.keys(validateReviewForm(emptyManualForm())).sort()).toEqual(
      ["factorId", "periodEnd", "periodStart", "quantity", "siteId", "unit"],
    );
  });

  it("rejects malformed dates and an end date before the start", () => {
    expect(validateReviewForm({ ...valid, periodStart: "01/04/2025" }).periodStart).toMatch(/date/i);
    expect(validateReviewForm({ ...valid, periodEnd: "2025-03-31" }).periodEnd).toMatch(/after/i);
    expect(validateReviewForm({ ...valid, periodEnd: "2025-04-01", periodStart: "2025-04-01" })).toEqual({});
  });

  it("rejects negative or non-numeric quantity and amount", () => {
    expect(validateReviewForm({ ...valid, quantity: "-5" }).quantity).toBeDefined();
    expect(validateReviewForm({ ...valid, quantity: "abc" }).quantity).toBeDefined();
    expect(validateReviewForm({ ...valid, amountLkr: "-1" }).amountLkr).toBeDefined();
    expect(validateReviewForm({ ...valid, quantity: "0", amountLkr: "68,750" }).amountLkr).toBeDefined();
    expect(validateReviewForm({ ...valid, quantity: "0", amountLkr: "68750.50" })).toEqual({});
  });

  it("rejects a unit that does not fit the factor (display check only; the engine converts)", () => {
    expect(validateReviewForm({ ...valid, unit: "MWh" })).toEqual({});
    expect(validateReviewForm({ ...valid, unit: "L" }).unit).toMatch(/kWh or MWh/);
    expect(validateReviewForm({ ...valid, factorId: "IPCC_DIESEL_STATIONARY", unit: "kWh" }).unit).toMatch(/takes L./);
    expect(validateReviewForm({ ...valid, factorId: "IPCC_PETROL_MOBILE", unit: "L" })).toEqual({});
    expect(validateReviewForm({ ...valid, factorId: "IPCC_LPG_STATIONARY", unit: "L" }).unit).toMatch(/kg/);
  });
});
