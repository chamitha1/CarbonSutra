import "server-only";
/**
 * DocumentStore on private Vercel Blob (docs/adr/0002-vercel-hobby-and-spark.md).
 * Reads use BLOB_READ_WRITE_TOKEN from the environment.
 */
import { del, get } from "@vercel/blob";
import type { DocumentStore } from "./index";

export const blobStore: DocumentStore = {
  async read(storagePath) {
    const result = await get(storagePath, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) throw new Error(`Document not found: ${storagePath}`);
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    return { bytes, mimeType: result.blob.contentType };
  },
  async remove(storagePath) {
    await del(storagePath);
  },
};
