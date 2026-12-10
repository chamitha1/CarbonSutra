/**
 * Pre-extracts demo documents so /api/extract serves them from the file-hash cache without calling
 * Gemini (ticket A11). Same acceptance as the app: the model's raw reply goes through
 * acceptExtraction, an invalid one is never cached. All I/O is injected; scripts/warm-extraction-cache.ts
 * wires Firestore and Gemini.
 */
import { createHash } from "node:crypto";
import { acceptExtraction } from "@/lib/ai/accept";
import type { CachedExtraction } from "@/lib/ai/extract";

export type WarmDeps = {
  getCached(sha256: string): Promise<CachedExtraction | null>;
  putCached(sha256: string, value: CachedExtraction): Promise<void>;
  callModel(input: { bytes: Uint8Array; mimeType: string }): Promise<{ raw: unknown; model: string }>;
};

export type WarmFile = { name: string; bytes: Uint8Array; mimeType: string };
export type WarmOutcome =
  | { name: string; sha256: string; result: "cached" | "already-cached" }
  | { name: string; sha256: string; result: "invalid"; error: string };

/** Hex SHA-256 of the file bytes: the key /api/extract looks up, so it must match extract.ts. */
export const fileHash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export async function warmExtractionCache(deps: WarmDeps, files: WarmFile[]): Promise<WarmOutcome[]> {
  const outcomes: WarmOutcome[] = [];
  for (const file of files) {
    const sha256 = fileHash(file.bytes);
    const existing = await deps.getCached(sha256);
    // Same test as extractDocument: a stored entry that no longer passes acceptance is refreshed.
    if (existing && acceptExtraction(existing.fields).status !== "invalid") {
      outcomes.push({ name: file.name, sha256, result: "already-cached" });
      continue;
    }
    const out = await deps.callModel({ bytes: file.bytes, mimeType: file.mimeType });
    const accepted = acceptExtraction(out.raw);
    if (accepted.status === "invalid") {
      outcomes.push({ name: file.name, sha256, result: "invalid", error: accepted.error });
      continue;
    }
    await deps.putCached(sha256, {
      model: out.model,
      fields: accepted.fields,
      lowConfidenceFields: accepted.lowConfidenceFields,
    });
    outcomes.push({ name: file.name, sha256, result: "cached" });
  }
  return outcomes;
}
