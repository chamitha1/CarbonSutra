import "server-only";
/** Production wiring for extractDocument: Firestore (admin), private Blob, Gemini. */
import { randomUUID } from "node:crypto";
import { adminConverters, adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import { blobDocumentStore } from "@/lib/storage/blob";
import { ExtractionSchema } from "@/types/api";
import type { ClassifyDeps } from "./classify";
import type { ExtractDeps } from "./extract";
import { callGeminiG1 } from "./gemini-g1";
import { callGeminiG2 } from "./gemini-g2";

export function productionExtractDeps(): ExtractDeps {
  const db = adminDb();
  const docRef = (companyId: string, id: string) =>
    db.collection(paths.documents(companyId)).doc(id).withConverter(adminConverters.document);
  return {
    async getDocument(companyId, id) {
      const snap = await docRef(companyId, id).get();
      return snap.exists ? (snap.data() ?? null) : null;
    },
    async setStatus(companyId, id, status) {
      await db.collection(paths.documents(companyId)).doc(id).update({ status });
    },
    read: (p) => blobDocumentStore.read(p),
    callModel: callGeminiG1,
    async getCached(sha) {
      const snap = await db.collection(paths.extractionCache()).doc(sha).get();
      return snap.exists ? (snap.data() as Awaited<ReturnType<ExtractDeps["getCached"]>>) : null;
    },
    async putCached(sha, value) {
      await db.collection(paths.extractionCache()).doc(sha).set(value);
    },
    async saveExtraction(e) {
      await db.collection(paths.extractions(e.companyId)).doc(e.id).set(e);
    },
    now: () => new Date().toISOString(),
    newId: () => randomUUID(),
  };
}

export function productionClassifyDeps(): ClassifyDeps {
  const db = adminDb();
  return {
    async getExtraction(companyId, id) {
      const snap = await db.collection(paths.extractions(companyId)).doc(id).get();
      const parsed = snap.exists ? ExtractionSchema.safeParse({ ...snap.data(), id: snap.id }) : null;
      return parsed?.success ? parsed.data : null;
    },
    callModel: callGeminiG2,
  };
}
