/**
 * Pure helpers for document upload and the document list (no Firebase, no Blob), so they can be unit-tested.
 */
import { MAX_DOCUMENT_BYTES, checkUpload, documentKey } from "@/lib/storage";
import type { DocumentStatus, SourceDocument } from "@/types/domain";

export type FileLike = { name: string; type: string; size: number };

const MAX_MB = Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024));

/** Returns an error message, or null when the file and site can be uploaded. */
export function validateUpload(file: FileLike | null, siteId: string): string | null {
  if (!file) return "Choose a file to upload.";
  if (!siteId) return "Choose the site this document belongs to.";
  const check = checkUpload(file.type, file.size);
  if (!check.ok) {
    return check.reason === "too_large"
      ? `The file is larger than ${MAX_MB} MB.`
      : "Only JPEG, PNG or PDF files can be uploaded.";
  }
  return null;
}

/** A storage-safe file name: keeps letters, digits, dot, dash and underscore. */
export function safeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "document";
}

/** SHA-256 of the file bytes as lowercase hex (Web Crypto: browser and Node). */
export async function sha256Hex(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type StatusTone = "neutral" | "progress" | "warning" | "success" | "danger";

export const STATUS_DISPLAY: Record<DocumentStatus, { label: string; tone: StatusTone }> = {
  uploaded: { label: "Uploaded", tone: "neutral" },
  extracting: { label: "Extracting", tone: "progress" },
  needs_review: { label: "Needs review", tone: "warning" },
  extracted: { label: "Extracted", tone: "progress" },
  confirmed: { label: "Confirmed", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export type NewDocumentInput = {
  id: string;
  companyId: string;
  siteId: string;
  uid: string;
  fileName: string; // already passed through safeFileName
  mimeType: string;
  sha256: string;
  now: Date;
};

/** The record the client creates after the file is stored. Status changes happen server-side. */
export function buildSourceDocument(i: NewDocumentInput): SourceDocument {
  return {
    id: i.id,
    companyId: i.companyId,
    siteId: i.siteId,
    storagePath: documentKey(i.companyId, i.id, i.fileName),
    fileName: i.fileName,
    mimeType: i.mimeType,
    sha256: i.sha256,
    status: "uploaded",
    uploadedBy: i.uid,
    uploadedAt: i.now.toISOString(),
  };
}

/** Newest upload first. */
export const sortDocuments = (docs: SourceDocument[]) =>
  [...docs].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

export type DocumentRow = SourceDocument & { siteName: string };

/** Newest first, with each document's site name ("Unknown site" if the site was deleted). */
export function toDocumentRows(docs: SourceDocument[], sites: { id: string; name: string }[]): DocumentRow[] {
  const names = new Map(sites.map((s) => [s.id, s.name]));
  return sortDocuments(docs).map((d) => ({ ...d, siteName: names.get(d.siteId) ?? "Unknown site" }));
}

/** The owner-only route that streams a source document (needs the Bearer token, so fetch it). */
export const documentFilePath = (documentId: string) => `/api/documents/${encodeURIComponent(documentId)}/file`;

/** A moment in Sri Lanka time, e.g. "10 Dec 2026, 05:30" (upload and confirmation times). */
export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
