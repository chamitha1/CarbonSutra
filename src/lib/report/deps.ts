import "server-only";
/** Production wiring for the ledger and report routes: Firestore (admin). Every read is Zod-parsed. */
import { adminConverters, adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import type { ReportDeps } from "./load";

export function productionReportDeps(): ReportDeps {
  const db = adminDb();
  return {
    async getCompany(companyId) {
      const snap = await db.doc(paths.company(companyId)).withConverter(adminConverters.company).get();
      return snap.data() ?? null;
    },
    async listSites(companyId) {
      const snap = await db.collection(paths.sites(companyId)).withConverter(adminConverters.site).get();
      return snap.docs.map((d) => d.data());
    },
    // A malformed stored activity throws: dropping it would silently understate the totals.
    async listActivities(companyId) {
      const snap = await db.collection(paths.activities(companyId)).withConverter(adminConverters.activity).get();
      return snap.docs.map((d) => d.data());
    },
    async listDocuments(companyId) {
      const snap = await db.collection(paths.documents(companyId)).withConverter(adminConverters.document).get();
      return snap.docs.map((d) => d.data());
    },
    async listFactors() {
      const snap = await db.collection(paths.emissionFactors()).withConverter(adminConverters.emissionFactor).get();
      return snap.docs.map((d) => d.data());
    },
    now: () => new Date().toISOString(),
  };
}
