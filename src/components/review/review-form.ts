/**
 * Pure review-queue form logic (no React, no Firebase) so it can be unit-tested.
 * Values are strings as typed in inputs. Emissions are never computed here: the engine does that.
 */
import { REVIEW_CONFIDENCE_THRESHOLD, type G1FieldName, type G2Classification } from "@/types/ai";
import { CreateActivityRequestSchema, type CreateActivityRequest, type Extraction } from "@/types/api";
import { z } from "zod";
import { ActivitySchema, IsoDate, type Activity, type FactorId, type Unit } from "@/types/domain";

export type ReviewFormValues = {
  siteId: string;
  factorId: FactorId | "";
  periodStart: string;
  periodEnd: string;
  quantity: string;
  unit: Unit | "";
  amountLkr: string;
  /** The classify route's suggestion, kept so we know whether the reviewer changed the factor. */
  suggestion: G2Classification | null;
  entryMethod: "ai" | "manual";
  /** Extracted fields the reviewer must check against the original. */
  flagged: G1FieldName[];
};

const str = (v: string | number | null) => (v === null ? "" : String(v));

export function formFromExtraction(
  extraction: Extraction,
  siteId: string,
  suggestion: G2Classification | null,
): ReviewFormValues {
  const f = extraction.fields;
  const flagged = new Set<G1FieldName>(extraction.lowConfidenceFields);
  for (const [name, read] of Object.entries(f) as [G1FieldName, { confidence: number }][]) {
    if (read.confidence < REVIEW_CONFIDENCE_THRESHOLD) flagged.add(name);
  }
  return {
    siteId,
    factorId: suggestion && suggestion.factorId !== "unclassifiable" ? suggestion.factorId : "",
    periodStart: str(f.periodStart.value),
    periodEnd: str(f.periodEnd.value),
    quantity: str(f.quantity.value),
    unit: f.unit.value ?? "",
    amountLkr: str(f.amountLkr.value),
    suggestion,
    entryMethod: "ai",
    flagged: [...flagged],
  };
}

/** Manual entry (G1/G2 fallback): nothing extracted, nothing suggested. */
export const emptyManualForm = (siteId = ""): ReviewFormValues => ({
  siteId,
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

/**
 * Units each factor accepts, used only to catch obvious mistakes in the form.
 * The engine owns unit conversion and all emissions maths.
 */
export const FACTOR_UNITS: Record<FactorId, Unit[]> = {
  LK_GRID_AVG: ["kWh", "MWh"],
  IPCC_DIESEL_STATIONARY: ["L"],
  IPCC_DIESEL_MOBILE: ["L"],
  IPCC_PETROL_MOBILE: ["L"],
  IPCC_LPG_STATIONARY: ["kg"],
};

export type ReviewFormField =
  "siteId" | "factorId" | "periodStart" | "periodEnd" | "quantity" | "unit" | "amountLkr";
export type ReviewFormErrors = Partial<Record<ReviewFormField, string>>;

const REQUIRED: [ReviewFormField, string][] = [
  ["siteId", "Choose the site."],
  ["factorId", "Choose an emission factor."],
  ["periodStart", "Enter the period start date."],
  ["periodEnd", "Enter the period end date."],
  ["quantity", "Enter the quantity."],
  ["unit", "Choose a unit."],
];

/** Errors keyed by field; an empty object means the form can be confirmed. */
export function validateReviewForm(v: ReviewFormValues): ReviewFormErrors {
  const errors: ReviewFormErrors = {};
  for (const [field, message] of REQUIRED) {
    if (!v[field].trim()) errors[field] = message;
  }
  for (const field of ["periodStart", "periodEnd"] as const) {
    if (!errors[field] && !IsoDate.safeParse(v[field]).success) errors[field] = "Enter a date as YYYY-MM-DD.";
  }
  if (!errors.periodStart && !errors.periodEnd && v.periodEnd < v.periodStart) {
    errors.periodEnd = "The end date must be on or after the start date.";
  }
  if (v.factorId && v.unit && !FACTOR_UNITS[v.factorId].includes(v.unit)) {
    errors.unit = `This factor takes ${FACTOR_UNITS[v.factorId].join(" or ")}.`;
  }
  if (!errors.quantity && !isNonNegativeNumber(v.quantity)) errors.quantity = "Enter a number of 0 or more.";
  if (v.amountLkr.trim() && !isNonNegativeNumber(v.amountLkr))
    errors.amountLkr = "Enter an amount in LKR, digits only.";
  return errors;
}

const isNonNegativeNumber = (s: string) => /^\d+(\.\d+)?$/.test(s.trim());

/**
 * Ids of the document and extraction being reviewed. extractionId is null for manual entry on a
 * document whose extraction failed; the whole source is null for manual entry without a document.
 */
export type ReviewSource = { sourceDocumentId: string; extractionId: string | null } | null;

/**
 * Request body for POST /api/activities. Carries quantities and the factor id only;
 * the engine computes tCO2e. Throws if the form is not valid, so callers validate first.
 */
export function toCreateActivityRequest(v: ReviewFormValues, source: ReviewSource): CreateActivityRequest {
  const errors = validateReviewForm(v);
  if (Object.keys(errors).length > 0)
    throw new Error(`Review form is not valid: ${Object.keys(errors).join(", ")}`);
  const keptSuggestion = v.suggestion !== null && v.suggestion.factorId === v.factorId;
  return CreateActivityRequestSchema.parse({
    siteId: v.siteId,
    sourceDocumentId: source?.sourceDocumentId ?? null,
    extractionId: source?.extractionId ?? null,
    factorId: v.factorId,
    periodStart: v.periodStart,
    periodEnd: v.periodEnd,
    quantity: Number(v.quantity),
    unit: v.unit,
    amountLkr: v.amountLkr.trim() ? Number(v.amountLkr) : null,
    classificationReason: keptSuggestion ? v.suggestion!.reason : null,
    entryMethod: v.entryMethod,
  });
}

export type ConfirmResult =
  { kind: "confirmed"; activity: Activity; tCO2e: number } | { kind: "needs-review"; message: string };

const ConfirmResponseSchema = z.object({ activity: ActivitySchema });

/** Reads POST /api/activities' response. The tCO2e shown is the engine's; anything unparseable needs review. */
export function confirmResult(response: unknown): ConfirmResult {
  const parsed = ConfirmResponseSchema.safeParse(response);
  if (!parsed.success) {
    return {
      kind: "needs-review",
      message: "The server's answer could not be checked. Leave this document for review.",
    };
  }
  return { kind: "confirmed", activity: parsed.data.activity, tCO2e: parsed.data.activity.tCO2e };
}
