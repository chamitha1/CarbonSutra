import "server-only";
/**
 * firebase-admin (server only). On App Hosting, FIREBASE_CONFIG is set automatically, so
 * initializeApp() needs no arguments and uses the runtime service account. Locally, run
 * `gcloud auth application-default login` or set GOOGLE_APPLICATION_CREDENTIALS.
 */
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type FirestoreDataConverter } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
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

const app =
  getApps()[0] ??
  (process.env.FIREBASE_CONFIG
    ? initializeApp()
    : initializeApp({
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      }));

export const adminAuth = () => getAuth(app);
export const adminDb = () => getFirestore(app);
export const adminBucket = () => getStorage(app).bucket();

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
