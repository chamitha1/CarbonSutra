/**
 * Decides whether a signed-in user may read a stored document and returns its bytes.
 * Pure over injected deps so the owner check is testable without Firestore or Blob.
 */
import type { SourceDocument } from "@/types/domain";
import { isOwnDocumentPath } from "./index";

export interface ServeDocumentDeps {
  /** Looks up inside the caller's own company only (company id === uid). */
  getDocument(companyId: string, id: string): Promise<SourceDocument | null>;
  read(storagePath: string): Promise<{ bytes: Uint8Array; mimeType: string }>;
}

export type ServeDocumentResult =
  | { kind: "ok"; bytes: Uint8Array; mimeType: string; fileName: string }
  | { kind: "not_found" };

/** Someone else's document and a missing one are both "not_found", so ids cannot be probed. */
export async function serveDocument(
  deps: ServeDocumentDeps,
  uid: string,
  documentId: string,
): Promise<ServeDocumentResult> {
  if (!/^[A-Za-z0-9._-]+$/.test(documentId)) return { kind: "not_found" };
  const doc = await deps.getDocument(uid, documentId);
  if (!doc || doc.companyId !== uid || !isOwnDocumentPath(uid, doc.storagePath)) {
    return { kind: "not_found" };
  }
  try {
    const { bytes, mimeType } = await deps.read(doc.storagePath);
    return { kind: "ok", bytes, mimeType, fileName: doc.fileName };
  } catch {
    return { kind: "not_found" };
  }
}
