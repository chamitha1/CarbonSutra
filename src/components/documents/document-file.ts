"use client";

import { authHeader } from "@/lib/db/client";
import { documentFilePath } from "./documents";

/**
 * The original file of a source document, fetched with the signed-in user's token (the route is
 * owner-only, so it cannot be linked directly). Throws an Error with a message fit to show.
 */
export async function fetchDocumentBlob(documentId: string): Promise<Blob> {
  const res = await fetch(documentFilePath(documentId), { headers: await authHeader() });
  if (!res.ok) throw new Error(`The document could not be loaded (${res.status}).`);
  return res.blob();
}
