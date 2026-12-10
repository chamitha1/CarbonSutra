/**
 * G1 acceptance: the only gate between a raw Gemini response and storage. Pure, no I/O.
 * Zod failure → "invalid" (never stored as accepted). Low confidence or a missing required
 * field → "needs-review". The account number is masked here, so nothing downstream sees it.
 */
import { REVIEW_CONFIDENCE_THRESHOLD, G1ExtractionSchema, type G1Extraction, type G1FieldName } from "@/types/ai";

/** Fields the engine cannot work without. A null here always goes to review. */
const REQUIRED_FIELDS: readonly G1FieldName[] = [
  "docType",
  "supplier",
  "periodStart",
  "periodEnd",
  "quantity",
  "unit",
];

export type AcceptResult =
  | { status: "ok"; fields: G1Extraction; lowConfidenceFields: [] }
  | { status: "needs-review"; fields: G1Extraction; lowConfidenceFields: G1FieldName[] }
  | { status: "invalid"; error: string };

/** Keeps the last 4 characters (PDPA data minimisation); the rest become "*". */
export function maskAccountNumber(raw: string): string {
  const s = raw.trim();
  if (s.length <= 4) return "*".repeat(s.length);
  return "*".repeat(s.length - 4) + s.slice(-4);
}

export function acceptExtraction(raw: unknown): AcceptResult {
  const parsed = G1ExtractionSchema.safeParse(raw);
  if (!parsed.success) {
    // Issue paths and messages only: never echo the input, it may hold an account number.
    const error = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return { status: "invalid", error };
  }

  const fields: G1Extraction = structuredClone(parsed.data);
  const account = fields.accountNumber.value;
  if (account !== null) fields.accountNumber.value = maskAccountNumber(account);

  const low = (Object.keys(fields) as G1FieldName[]).filter((name) => {
    const { value, confidence } = fields[name];
    if (value === null) return REQUIRED_FIELDS.includes(name);
    return confidence < REVIEW_CONFIDENCE_THRESHOLD;
  });

  const start = fields.periodStart.value;
  const end = fields.periodEnd.value;
  if (start !== null && end !== null && end < start) {
    for (const name of ["periodStart", "periodEnd"] as const) if (!low.includes(name)) low.push(name);
  }

  if (low.length === 0) return { status: "ok", fields, lowConfidenceFields: [] };
  return { status: "needs-review", fields, lowConfidenceFields: low };
}
