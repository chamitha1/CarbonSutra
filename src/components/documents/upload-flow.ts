/**
 * The upload sequence with its side effects injected, so the ordering and failure handling
 * can be unit-tested. use-upload.ts binds the real Blob, Firestore and /api adapters.
 */
import type { SourceDocument } from "@/types/domain";
import { buildSourceDocument, safeFileName, sha256Hex, validateUpload } from "./documents";

export type UploadDeps = {
  newDocumentId: () => string;
  putFile: (storagePath: string, file: File) => Promise<void>;
  saveDocument: (doc: SourceDocument) => Promise<void>;
  requestExtraction: (sourceDocumentId: string) => Promise<void>;
  now: () => Date;
};

export type UploadResult =
  { ok: true; document: SourceDocument; extractionError?: string } | { ok: false; error: string };

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

export async function runUpload(
  deps: UploadDeps,
  input: { file: File | null; siteId: string; companyId: string; uid: string },
): Promise<UploadResult> {
  const invalid = validateUpload(input.file, input.siteId);
  if (invalid || !input.file) return { ok: false, error: invalid ?? "Choose a file to upload." };
  const file = input.file;

  let document: SourceDocument;
  try {
    document = buildSourceDocument({
      id: deps.newDocumentId(),
      companyId: input.companyId,
      siteId: input.siteId,
      uid: input.uid,
      fileName: safeFileName(file.name),
      mimeType: file.type,
      sha256: await sha256Hex(await file.arrayBuffer()),
      now: deps.now(),
    });
    await deps.putFile(document.storagePath, file);
    await deps.saveDocument(document);
  } catch (err) {
    return { ok: false, error: `Upload failed: ${message(err)}` };
  }

  // The document is stored either way; a failed extract call leaves it "uploaded" for a retry.
  try {
    await deps.requestExtraction(document.id);
    return { ok: true, document };
  } catch (err) {
    return { ok: true, document, extractionError: message(err) };
  }
}
