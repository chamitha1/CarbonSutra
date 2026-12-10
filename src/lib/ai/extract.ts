/**
 * G1 pipeline: stored file → Gemini → acceptance → stored Extraction. All I/O is injected so
 * the status machine and caching are unit-tested without Firestore, Blob or Gemini.
 * Status: extracting → extracted | needs_review | failed. A cached result skips the model.
 */
import type { Extraction } from "@/types/api";
import type { G1FieldName } from "@/types/ai";
import type { G1Extraction } from "@/types/ai";
import type { DocumentStatus, SourceDocument } from "@/types/domain";
import { acceptExtraction } from "./accept";

export type CachedExtraction = {
  model: string;
  fields: G1Extraction; // already masked
  lowConfidenceFields: G1FieldName[];
};

export type ExtractDeps = {
  getDocument(companyId: string, documentId: string): Promise<SourceDocument | null>;
  setStatus(companyId: string, documentId: string, status: DocumentStatus): Promise<void>;
  read(storagePath: string): Promise<{ bytes: Uint8Array; mimeType: string }>;
  /** Returns the raw, unvalidated model output. */
  callModel(input: { bytes: Uint8Array; mimeType: string }): Promise<{ raw: unknown; model: string }>;
  getCached(sha256: string): Promise<CachedExtraction | null>;
  putCached(sha256: string, value: CachedExtraction): Promise<void>;
  saveExtraction(extraction: Extraction): Promise<void>;
  now(): string;
  newId(): string;
};

export type ExtractOutcome =
  | { kind: "extraction"; extraction: Extraction }
  | { kind: "invalid"; error: string };

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function extractDocument(
  deps: ExtractDeps,
  companyId: string,
  documentId: string,
): Promise<ExtractOutcome> {
  const doc = await deps.getDocument(companyId, documentId);
  if (!doc) throw new Error(`Source document ${documentId} not found`);

  await deps.setStatus(companyId, documentId, "extracting");
  try {
    const file = await deps.read(doc.storagePath);
    // Hash the bytes we actually read; the client-supplied sha256 is not trusted for the cache.
    const hash = await sha256Hex(file.bytes);

    let result: CachedExtraction;
    let model: string;
    let cached = false;
    const hit = await deps.getCached(hash);
    if (hit) {
      result = hit;
      model = hit.model;
      cached = true;
    } else {
      const out = await deps.callModel(file);
      const accepted = acceptExtraction(out.raw);
      if (accepted.status === "invalid") {
        await deps.setStatus(companyId, documentId, "needs_review");
        return { kind: "invalid", error: accepted.error };
      }
      model = out.model;
      result = { model, fields: accepted.fields, lowConfidenceFields: accepted.lowConfidenceFields };
      await deps.putCached(hash, result);
    }

    const needsReview = result.lowConfidenceFields.length > 0;
    const extraction: Extraction = {
      id: deps.newId(),
      companyId,
      sourceDocumentId: documentId,
      model,
      fields: result.fields,
      needsReview,
      lowConfidenceFields: result.lowConfidenceFields,
      cached,
      createdAt: deps.now(),
    };
    await deps.saveExtraction(extraction);
    await deps.setStatus(companyId, documentId, needsReview ? "needs_review" : "extracted");
    return { kind: "extraction", extraction };
  } catch (err) {
    await deps.setStatus(companyId, documentId, "failed");
    throw err;
  }
}
