/**
 * G2 pipeline: stored extraction → Gemini → acceptance → suggested factor. The result is only a
 * suggestion; the person confirms it, and the engine (never the AI) computes emissions.
 * All I/O is injected so it is unit-tested without Firestore or Gemini.
 */
import { G2ClassificationSchema, type G2Classification } from "@/types/ai";
import type { Extraction } from "@/types/api";

const UNCLASSIFIABLE_INVALID: G2Classification = {
  factorId: "unclassifiable",
  reason: "Model output was not a valid factor suggestion; needs review.",
};

/** The only gate between a raw G2 response and the UI: an enum id or "unclassifiable". */
export function acceptClassification(raw: unknown): G2Classification {
  const parsed = G2ClassificationSchema.safeParse(raw);
  return parsed.success ? parsed.data : UNCLASSIFIABLE_INVALID;
}

const UNCLASSIFIABLE_FAILED: G2Classification = {
  factorId: "unclassifiable",
  reason: "Classification was unavailable; choose a factor manually.",
};

export type ClassifyOutcome = { kind: "classification"; classification: G2Classification } | { kind: "not_found" };

export type ClassifyDeps = {
  getExtraction(companyId: string, extractionId: string): Promise<Extraction | null>;
  /** Returns the raw, unvalidated model output. */
  callModel(fields: Extraction["fields"]): Promise<unknown>;
};

export async function classifyExtraction(
  deps: ClassifyDeps,
  companyId: string,
  extractionId: string,
): Promise<ClassifyOutcome> {
  const extraction = await deps.getExtraction(companyId, extractionId);
  if (!extraction) return { kind: "not_found" };
  try {
    return { kind: "classification", classification: acceptClassification(await deps.callModel(extraction.fields)) };
  } catch (err) {
    // Rate limit, network or refusal: the person can still pick a factor by hand.
    console.warn("G2 model call failed", err instanceof Error ? err.message : err);
    return { kind: "classification", classification: UNCLASSIFIABLE_FAILED };
  }
}
