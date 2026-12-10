import "server-only";
/** Production wiring for share links: Firestore (admin). Every read is Zod-parsed by the converter. */
import { randomBytes, randomUUID } from "node:crypto";
import { adminConverters, adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import { productionReportDeps } from "@/lib/report/deps";
import { loadReport } from "@/lib/report/load";
import { parsePeriodId } from "@/types/domain";
import type { ShareDeps } from "./share";

export function productionShareDeps(): ShareDeps {
  const db = adminDb();
  const links = () => db.collection(paths.shareLinks()).withConverter(adminConverters.shareLink);
  const auditEvents = (companyId: string) => db.collection(paths.auditEvents(companyId));

  return {
    async createLink(link, auditEvent) {
      const batch = db.batch();
      batch.create(links().doc(link.id), link);
      batch.set(auditEvents(link.companyId).doc(auditEvent.id), auditEvent);
      await batch.commit();
    },
    async revokeLink(token, decide) {
      return db.runTransaction(async (tx) => {
        const ref = links().doc(token);
        const link = (await tx.get(ref)).data() ?? null;
        const decision = decide(link);
        if (decision.kind === "revoke") {
          tx.update(ref, { revokedAt: decision.revokedAt });
          tx.set(auditEvents(decision.auditEvent.companyId).doc(decision.auditEvent.id), decision.auditEvent);
        }
        return decision;
      });
    },
    async getLink(token) {
      return (await links().doc(token).get()).data() ?? null;
    },
    async loadReport(companyId, period) {
      const outcome = await loadReport(productionReportDeps(), companyId, parsePeriodId(period));
      return outcome.kind === "report" ? outcome.report : null;
    },
    // 32 random bytes → 43 base64url characters: unguessable and safe in a URL path.
    newToken: () => randomBytes(32).toString("base64url"),
    newId: () => randomUUID(),
    now: () => new Date().toISOString(),
  };
}
