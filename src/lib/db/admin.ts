import "server-only";
/**
 * firebase-admin (server only). On Vercel nothing is injected, so credentials come from
 * FIREBASE_SERVICE_ACCOUNT_KEY (see service-account.ts). Without it, fall back to application
 * default credentials: `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type FirestoreDataConverter } from "firebase-admin/firestore";
import type { z } from "zod";
import {
  ActivitySchema,
  AuditEventSchema,
  CompanySchema,
  EmissionFactorSchema,
  ShareLinkSchema,
  SiteSchema,
  SourceDocumentSchema,
} from "@/types/domain";
import { zodCodec } from "./collections";
import { parseServiceAccountKey } from "./service-account";

const serviceAccount = parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);

const app =
  getApps()[0] ??
  initializeApp({
    projectId: serviceAccount?.projectId ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    ...(serviceAccount ? { credential: cert(serviceAccount) } : {}),
  });

export const adminAuth = () => getAuth(app);
export const adminDb = () => getFirestore(app);

const converter = <S extends z.ZodType<{ id: string }>>(schema: S): FirestoreDataConverter<z.infer<S>> => {
  const codec = zodCodec(schema);
  return {
    toFirestore: (model) => codec.toFirestore(model as z.infer<S>),
    fromFirestore: (snap) => codec.fromFirestore(snap.id, snap.data()),
  };
};

export const adminConverters = {
  company: converter(CompanySchema),
  site: converter(SiteSchema),
  document: converter(SourceDocumentSchema),
  activity: converter(ActivitySchema),
  auditEvent: converter(AuditEventSchema),
  emissionFactor: converter(EmissionFactorSchema),
  shareLink: converter(ShareLinkSchema),
};
