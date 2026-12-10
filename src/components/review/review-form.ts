/**
 * Pure review-queue form logic (no React, no Firebase) so it can be unit-tested.
 * Values are strings as typed in inputs. Emissions are never computed here: the engine does that.
 */
import { REVIEW_CONFIDENCE_THRESHOLD, type G1FieldName, type G2Classification } from "@/types/ai";
import { CreateActivityRequestSchema, type CreateActivityRequest, type Extraction } from "@/types/api";
import { z } from "zod";
import {
  ActivitySchema,
  IsoDate,
  type Activity,
  type DocumentStatus,
  type FactorId,
  type Period,
  type SourceDocument,
  type Unit,
} from "@/types/domain";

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

const toInputText = (v: string | number | null) => (v === null ? "" : String(v));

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
    periodStart: toInputText(f.periodStart.value),
    periodEnd: toInputText(f.periodEnd.value),
    quantity: toInputText(f.quantity.value),
    unit: f.unit.value ?? "",
    amountLkr: toInputText(f.amountLkr.value),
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
  if (!errors.quantity && !isNonNegativeNumber(v.quantity))
    errors.quantity = "Enter a number of 0 or more, digits only (for example 1250 or 0.5).";
  if (v.amountLkr.trim() && !isNonNegativeNumber(v.amountLkr))
    errors.amountLkr = "Enter an amount in LKR, digits only (for example 68750).";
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
    classificationReason: keptReason(v),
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

/** The AI reason travels with the activity only when the reviewer kept the suggested factor. */
const keptReason = (v: ReviewFormValues): string | null =>
  v.suggestion && v.suggestion.factorId === v.factorId ? v.suggestion.reason : null;

/**
 * A factor suggestion that arrives after the form is shown. Records it, and fills the factor
 * only if the reviewer has not picked one, so their edits are never overwritten.
 */
export function applySuggestion(v: ReviewFormValues, suggestion: G2Classification): ReviewFormValues {
  const factorId = !v.factorId && suggestion.factorId !== "unclassifiable" ? suggestion.factorId : v.factorId;
  return { ...v, suggestion, factorId };
}

/** Document states a person still has to confirm, with how the queue describes each. */
export const QUEUE_LABEL = {
  needs_review: "Needs review",
  extracted: "Ready to confirm",
  uploaded: "Not extracted",
  failed: "Extraction failed",
} as const satisfies Partial<Record<DocumentStatus, string>>;
export type QueuedStatus = keyof typeof QUEUE_LABEL;

/**
 * Which form each queued state opens. Mirrors the confirm route: AI entries only from
 * needs_review/extracted; uploaded and failed documents (even with an old extraction) go manual.
 */
export const QUEUE_ENTRY_METHOD: Record<QueuedStatus, ReviewFormValues["entryMethod"]> = {
  needs_review: "ai",
  extracted: "ai",
  uploaded: "manual",
  failed: "manual",
};

const isQueued = (status: DocumentStatus): status is QueuedStatus => status in QUEUE_LABEL;

/**
 * The review queue: every document not yet confirmed and not mid-extraction. High-confidence
 * extractions are included ("Ready to confirm") because every activity needs a named confirmer.
 * `confirmedIds` hides documents confirmed in this session until the server's status arrives.
 */
export function reviewQueue<D extends Pick<SourceDocument, "id" | "status">>(
  docs: D[],
  confirmedIds: ReadonlySet<string>,
): (D & { status: QueuedStatus })[] {
  return docs.filter((d): d is D & { status: QueuedStatus } => isQueued(d.status) && !confirmedIds.has(d.id));
}

/**
 * The warning text when an activity's period start falls outside the company's reporting period,
 * else null. Mirrors the server's rule (an activity belongs to the period its bill starts in), so a
 * warned activity is exactly one the ledger and report will hide. Display only: it never blocks.
 */
export function outsideReportingPeriodWarning(periodStart: string, reporting: Period | null): string | null {
  if (!reporting || !IsoDate.safeParse(periodStart).success) return null;
  if (periodStart >= reporting.start && periodStart <= reporting.end) return null;
  return (
    `This date falls outside your active reporting period (${reporting.start} to ${reporting.end}). ` +
    "It will be saved, but won't appear in your ledger or report until you update your reporting period in Settings."
  );
}
