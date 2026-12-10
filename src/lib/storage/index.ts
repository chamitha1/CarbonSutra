/**
 * Source document storage contract. The provider (private Vercel Blob, see
 * docs/adr/0002-vercel-hobby-and-spark.md) sits behind `DocumentStore`, so swapping it touches
 * one module. `SourceDocument.storagePath` holds the pathname from `documentKey`, never a URL:
 * files are private and only an authenticated route streams them.
 */

/** Hobby Blob quota is small and Functions cap request bodies at 4.5 MB, so uploads go direct. */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_DOCUMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
export type AllowedDocumentType = (typeof ALLOWED_DOCUMENT_TYPES)[number];

/** Pathname inside the store: companies/{companyId}/documents/{documentId}/{fileName}. */
export const documentKey = (companyId: string, documentId: string, fileName: string) =>
  `companies/${companyId}/documents/${documentId}/${fileName}`;

export type UploadCheck = { ok: true } | { ok: false; reason: "too_large" | "type_not_allowed" };

export function checkUpload(mimeType: string, sizeBytes: number): UploadCheck {
  if (!(ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(mimeType)) {
    return { ok: false, reason: "type_not_allowed" };
  }
  if (sizeBytes > MAX_DOCUMENT_BYTES) return { ok: false, reason: "too_large" };
  return { ok: true };
}

export interface DocumentStore {
  /** Server-side read, used for Gemini extraction and for streaming to a signed-in owner. */
  read(storagePath: string): Promise<{ bytes: Uint8Array; mimeType: string }>;
  remove(storagePath: string): Promise<void>;
}

/**
 * True when `pathname` is a document key inside this user's company (company id === uid),
 * with a single safe file name and no traversal. The upload route issues tokens only for these.
 */
export function isOwnDocumentPath(uid: string, pathname: string): boolean {
  const prefix = `companies/${uid}/documents/`;
  if (!uid || !pathname.startsWith(prefix)) return false;
  const rest = pathname.slice(prefix.length).split("/");
  return rest.length === 2 && rest.every((part) => /^[A-Za-z0-9._-]+$/.test(part) && part !== "." && part !== "..");
}
