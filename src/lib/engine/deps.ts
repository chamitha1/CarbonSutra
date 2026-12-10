import "server-only";
/** Production wiring for confirmActivity: Firestore (admin). */
import { randomUUID } from "node:crypto";
import { adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import { EmissionFactorSchema, SourceDocumentSchema } from "@/types/domain";
import { DocumentAlreadyConfirmedError, type ConfirmDeps } from "./confirm";

const byVersionDesc = (a: { version: string }, b: { version: string }) =>
  b.version.localeCompare(a.version, undefined, { numeric: true });

export function productionConfirmDeps(): ConfirmDeps {
  const db = adminDb();
  return {
    async getCurrentFactor(factorId) {
      const snap = await db.collection(paths.emissionFactors()).where("id", "==", factorId).get();
      // Pick the newest version first, then validate it: a malformed newest version must fail
      // loudly, never silently pin the Activity to an older factor.
      const newest = snap.docs.map((d) => d.data() as { version: string }).sort(byVersionDesc)[0];
      return newest ? EmissionFactorSchema.parse(newest) : null;
    },
    async siteExists(companyId, siteId) {
      return (await db.collection(paths.sites(companyId)).doc(siteId).get()).exists;
    },
    async getDocument(companyId, id) {
      const snap = await db.collection(paths.documents(companyId)).doc(id).get();
      const parsed = snap.exists ? SourceDocumentSchema.safeParse({ ...snap.data(), id: snap.id }) : null;
      return parsed?.success ? parsed.data : null; // unreadable stored document: 404, not a 500
    },
    async getExtraction(companyId, id) {
      const snap = await db.collection(paths.extractions(companyId)).doc(id).get();
      const sourceDocumentId = snap.data()?.sourceDocumentId;
      return snap.exists && typeof sourceDocumentId === "string" ? { sourceDocumentId } : null;
    },
    async commit({ activity, auditEvent, documentId }) {
      const { companyId } = activity;
      await db.runTransaction(async (tx) => {
        const docRef = documentId ? db.collection(paths.documents(companyId)).doc(documentId) : null;
        // Re-read inside the transaction so two concurrent confirms cannot both succeed.
        if (docRef && (await tx.get(docRef)).data()?.status === "confirmed") {
          throw new DocumentAlreadyConfirmedError();
        }
        tx.set(db.collection(paths.activities(companyId)).doc(activity.id), activity);
        tx.set(db.collection(paths.auditEvents(companyId)).doc(auditEvent.id), auditEvent);
        if (docRef) tx.update(docRef, { status: "confirmed" });
      });
    },
    now: () => new Date().toISOString(),
    newId: () => randomUUID(),
  };
}
