import "server-only";
/** Production wiring for confirmActivity: Firestore (admin). */
import { randomUUID } from "node:crypto";
import { adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import { EmissionFactorSchema, SourceDocumentSchema } from "@/types/domain";
import type { ConfirmDeps } from "./confirm";

const byVersionDesc = (a: { version: string }, b: { version: string }) =>
  b.version.localeCompare(a.version, undefined, { numeric: true });

export function productionConfirmDeps(): ConfirmDeps {
  const db = adminDb();
  return {
    async getCurrentFactor(factorId) {
      const snap = await db.collection(paths.emissionFactors()).where("id", "==", factorId).get();
      const factors = snap.docs.map((d) => EmissionFactorSchema.parse(d.data())).sort(byVersionDesc);
      return factors[0] ?? null;
    },
    async siteExists(companyId, siteId) {
      return (await db.collection(paths.sites(companyId)).doc(siteId).get()).exists;
    },
    async getDocument(companyId, id) {
      const snap = await db.collection(paths.documents(companyId)).doc(id).get();
      return snap.exists ? SourceDocumentSchema.parse({ ...snap.data(), id: snap.id }) : null;
    },
    async extractionExists(companyId, id) {
      return (await db.collection(paths.extractions(companyId)).doc(id).get()).exists;
    },
    async commit({ activity, auditEvent, documentId }) {
      const batch = db.batch();
      batch.set(db.collection(paths.activities(activity.companyId)).doc(activity.id), activity);
      batch.set(db.collection(paths.auditEvents(activity.companyId)).doc(auditEvent.id), auditEvent);
      if (documentId) {
        batch.update(db.collection(paths.documents(activity.companyId)).doc(documentId), { status: "confirmed" });
      }
      await batch.commit();
    },
    now: () => new Date().toISOString(),
    newId: () => randomUUID(),
  };
}
