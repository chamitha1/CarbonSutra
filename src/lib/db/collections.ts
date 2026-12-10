/**
 * Firestore layout. One company per user: companies/{companyId} where companyId === owner uid.
 *
 * companies/{companyId}
 *   sites/{siteId}
 *   documents/{documentId}      SourceDocument   (client may create; status updated server-side)
 *   extractions/{extractionId}  Extraction       (server-only writes)
 *   activities/{activityId}     Activity         (server-only writes: engine computes tCO2e)
 *   auditEvents/{eventId}       AuditEvent       (server-only, append-only)
 * emissionFactors/{FACTOR_ID@version}  EmissionFactor (seeded by script; read-only)
 * shareLinks/{token}                   ShareLink      (server-only)
 * extractionCache/{sha256}             cached G1 result for the demo (server-only)
 *
 * Files are not in Firestore: see src/lib/storage (documentKey) for the private Blob pathname.
 */
import type { z } from "zod";

export const COLLECTIONS = {
  companies: "companies",
  sites: "sites",
  documents: "documents",
  extractions: "extractions",
  activities: "activities",
  auditEvents: "auditEvents",
  emissionFactors: "emissionFactors",
  shareLinks: "shareLinks",
  extractionCache: "extractionCache",
} as const;

export const paths = {
  company: (companyId: string) => `${COLLECTIONS.companies}/${companyId}`,
  sites: (companyId: string) => `${paths.company(companyId)}/${COLLECTIONS.sites}`,
  documents: (companyId: string) => `${paths.company(companyId)}/${COLLECTIONS.documents}`,
  extractions: (companyId: string) => `${paths.company(companyId)}/${COLLECTIONS.extractions}`,
  activities: (companyId: string) => `${paths.company(companyId)}/${COLLECTIONS.activities}`,
  auditEvents: (companyId: string) => `${paths.company(companyId)}/${COLLECTIONS.auditEvents}`,
  emissionFactors: () => COLLECTIONS.emissionFactors,
  shareLinks: () => COLLECTIONS.shareLinks,
  extractionCache: () => COLLECTIONS.extractionCache,
};

/**
 * Converter logic shared by the client SDK and firebase-admin: documents store their own
 * `id` field too, and every read is validated with the domain Zod schema. The stored `id` wins over
 * the document id: emission factors live at FACTOR_ID@version but their `id` is the bare FACTOR_ID.
 */
export const zodCodec = <S extends z.ZodType<{ id: string }>>(schema: S) => ({
  toFirestore: (model: z.infer<S>) => ({ ...model }) as Record<string, unknown>,
  fromFirestore: (id: string, data: Record<string, unknown>): z.infer<S> => schema.parse({ id, ...data }),
});
