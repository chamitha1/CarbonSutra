import { describe, expect, it } from "vitest";
import { fixtureActivities, fixtureDocuments, fixtureExtractions } from "@/lib/fixtures";
import type { DocumentStatus } from "@/types/domain";
import type { DocumentRow } from "@/components/documents/documents";
import type { Extraction } from "@/types/api";
import { CreateActivityRequestSchema } from "@/types/api";
import {
  emptyManualForm,
  formFromExtraction,
  applySuggestion,
  confirmResult,
  QUEUE_ENTRY_METHOD,
  QUEUE_LABEL,
  outsideReportingPeriodWarning,
  reviewQueue,
  toCreateActivityRequest,
  validateReviewForm,
  type ReviewFormValues,
} from "./review-form";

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
      fields: {
        ...ceb.fields,
        quantity: { value: 1250, confidence: 0.79 },
        unit: { value: "kWh", confidence: 0.8 },
      },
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
    expect(Object.keys(validateReviewForm(emptyManualForm())).sort()).toEqual([
      "factorId",
      "periodEnd",
      "periodStart",
      "quantity",
      "siteId",
      "unit",
    ]);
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
    expect(validateReviewForm({ ...valid, factorId: "IPCC_DIESEL_STATIONARY", unit: "kWh" }).unit).toMatch(
      /takes L./,
    );
    expect(validateReviewForm({ ...valid, factorId: "IPCC_PETROL_MOBILE", unit: "L" })).toEqual({});
    expect(validateReviewForm({ ...valid, factorId: "IPCC_LPG_STATIONARY", unit: "L" }).unit).toMatch(/kg/);
  });
});

describe("toCreateActivityRequest", () => {
  const reviewed: ReviewFormValues = {
    ...formFromExtraction(ceb, "site-1", { factorId: "LK_GRID_AVG", reason: "CEB bill" }),
  };

  it("builds a schema-valid AI request carrying the document, extraction and kept reason", () => {
    const body = toCreateActivityRequest(reviewed, {
      sourceDocumentId: "doc-ceb-apr",
      extractionId: "ext-ceb-apr",
    });
    expect(CreateActivityRequestSchema.parse(body)).toEqual({
      siteId: "site-1",
      sourceDocumentId: "doc-ceb-apr",
      extractionId: "ext-ceb-apr",
      factorId: "LK_GRID_AVG",
      periodStart: "2025-04-01",
      periodEnd: "2025-04-30",
      quantity: 1250,
      unit: "kWh",
      amountLkr: 68750,
      classificationReason: "CEB bill",
      entryMethod: "ai",
    });
  });

  it("drops the AI reason when the reviewer picked a different factor", () => {
    const body = toCreateActivityRequest(
      { ...reviewed, factorId: "IPCC_DIESEL_STATIONARY", unit: "L" },
      { sourceDocumentId: "doc-ceb-apr", extractionId: "ext-ceb-apr" },
    );
    expect(body.classificationReason).toBeNull();
  });

  it("builds a manual request with no document, no extraction, no reason and a blank amount as null", () => {
    const body = toCreateActivityRequest({ ...valid, quantity: "40.5", unit: "kWh" }, null);
    expect(CreateActivityRequestSchema.parse(body)).toMatchObject({
      sourceDocumentId: null,
      extractionId: null,
      classificationReason: null,
      amountLkr: null,
      quantity: 40.5,
      entryMethod: "manual",
    });
  });

  it("links the document but no extraction for manual entry on a failed document", () => {
    const body = toCreateActivityRequest(valid, { sourceDocumentId: "doc-failed", extractionId: null });
    expect(CreateActivityRequestSchema.parse(body)).toMatchObject({
      sourceDocumentId: "doc-failed",
      extractionId: null,
      entryMethod: "manual",
    });
  });

  it("refuses to build a request from an invalid form", () => {
    expect(() => toCreateActivityRequest(emptyManualForm(), null)).toThrow();
  });
});

describe("confirmResult", () => {
  const activity = { ...fixtureActivities[0], tCO2e: 0.7413 };

  it("shows the engine-computed tCO2e from the response, as-is", () => {
    expect(confirmResult({ activity })).toEqual({ kind: "confirmed", activity, tCO2e: 0.7413 });
  });

  it("treats a response that fails the Activity schema as needs review, never accepted", () => {
    expect(confirmResult({ activity: { ...activity, tCO2e: -1 } }).kind).toBe("needs-review");
    expect(confirmResult({ activity: { ...activity, factorVersion: undefined } }).kind).toBe("needs-review");
    expect(confirmResult({ error: "boom" }).kind).toBe("needs-review");
    expect(confirmResult(null).kind).toBe("needs-review");
  });
});

describe("applySuggestion", () => {
  const loaded = formFromExtraction(ceb, "site-1", null);

  it("fills the factor and reason when the suggestion arrives after the form is shown", () => {
    const s = { factorId: "LK_GRID_AVG" as const, reason: "CEB bill" };
    expect(applySuggestion(loaded, s)).toMatchObject({ factorId: "LK_GRID_AVG", suggestion: s });
  });

  it("never overwrites a factor the reviewer already picked", () => {
    const picked = { ...loaded, factorId: "IPCC_DIESEL_STATIONARY" as const, quantity: "99" };
    const next = applySuggestion(picked, { factorId: "LK_GRID_AVG", reason: "CEB bill" });
    expect(next).toMatchObject({ factorId: "IPCC_DIESEL_STATIONARY", quantity: "99" });
    expect(next.suggestion?.reason).toBe("CEB bill");
  });

  it("records an unclassifiable suggestion without choosing a factor", () => {
    expect(applySuggestion(loaded, { factorId: "unclassifiable", reason: "Unclear" }).factorId).toBe("");
  });
});

describe("reviewQueue", () => {
  const doc = (id: string, status: DocumentStatus): DocumentRow => ({
    ...fixtureDocuments[0],
    id,
    status,
    siteName: "HQ",
  });
  const docs = [
    doc("a", "needs_review"),
    doc("b", "extracted"),
    doc("c", "uploaded"),
    doc("d", "failed"),
    doc("e", "extracting"),
    doc("f", "confirmed"),
  ];

  it("lists every document a person still has to confirm, and nothing in progress or done", () => {
    expect(reviewQueue(docs, new Set()).map((d) => d.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("drops documents confirmed in this session before the server status arrives", () => {
    expect(reviewQueue(docs, new Set(["b", "d"])).map((d) => d.id)).toEqual(["a", "c"]);
  });

  it("labels each queued state for the reviewer", () => {
    expect(QUEUE_LABEL).toEqual({
      needs_review: "Needs review",
      extracted: "Ready to confirm",
      uploaded: "Not extracted",
      failed: "Extraction failed",
    });
  });

  it("opens the AI form only where the confirm route accepts AI entries; manual entry otherwise", () => {
    expect(QUEUE_ENTRY_METHOD).toEqual({
      needs_review: "ai",
      extracted: "ai",
      uploaded: "manual",
      failed: "manual",
    });
  });
});

describe("outsideReportingPeriodWarning", () => {
  const fy = { start: "2025-04-01", end: "2026-03-31" };

  it("warns, naming the period, when the bill starts before it", () => {
    const w = outsideReportingPeriodWarning("2024-11-01", fy);
    expect(w).toContain("2025-04-01 to 2026-03-31");
    expect(w).toContain("will be saved");
  });

  it("warns when the bill starts after it", () => {
    expect(outsideReportingPeriodWarning("2026-04-01", fy)).not.toBeNull();
  });

  it("is silent on both boundary days", () => {
    expect(outsideReportingPeriodWarning("2025-04-01", fy)).toBeNull();
    expect(outsideReportingPeriodWarning("2026-03-31", fy)).toBeNull();
  });

  it("goes by the start date only: a bill straddling the boundary is in the period it starts in", () => {
    expect(outsideReportingPeriodWarning("2026-03-20", fy)).toBeNull();
  });

  it("is silent while the date is empty or half typed, or the company has not loaded", () => {
    expect(outsideReportingPeriodWarning("", fy)).toBeNull();
    expect(outsideReportingPeriodWarning("2024-1", fy)).toBeNull();
    expect(outsideReportingPeriodWarning("2024-11-01", null)).toBeNull();
  });
});
