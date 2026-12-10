import "server-only";
/** Private Vercel Blob implementation of DocumentStore (see ./index.ts). */
import { del, get } from "@vercel/blob";
import type { DocumentStore } from "./index";

export const blobDocumentStore: DocumentStore = {
  async read(storagePath) {
    const res = await get(storagePath, { access: "private" });
    if (!res || res.statusCode !== 200) throw new Error(`Document not found in store: ${storagePath}`);
    const bytes = new Uint8Array(await new Response(res.stream).arrayBuffer());
    return { bytes, mimeType: res.blob.contentType };
  },
  async remove(storagePath) {
    await del(storagePath);
  },
};
