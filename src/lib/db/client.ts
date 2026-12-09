"use client";
/**
 * Firebase client SDK (browser). Config comes from NEXT_PUBLIC_FIREBASE_* (public values).
 */
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
  type SnapshotOptions,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import type { z } from "zod";
import {
  CompanySchema,
  SiteSchema,
  SourceDocumentSchema,
  ActivitySchema,
  EmissionFactorSchema,
} from "@/types/domain";
import { zodCodec } from "./collections";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);

const converter = <S extends z.ZodType<{ id: string }>>(schema: S): FirestoreDataConverter<z.infer<S>> => {
  const codec = zodCodec(schema);
  return {
    toFirestore: (model) => codec.toFirestore(model as z.infer<S>),
    fromFirestore: (snap: QueryDocumentSnapshot, options?: SnapshotOptions) =>
      codec.fromFirestore(snap.id, snap.data(options)),
  };
};

export const converters = {
  company: converter(CompanySchema),
  site: converter(SiteSchema),
  document: converter(SourceDocumentSchema),
  activity: converter(ActivitySchema),
  emissionFactor: converter(EmissionFactorSchema),
};

/** Attach to every /api call: Authorization: Bearer <token>. */
export async function authHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
