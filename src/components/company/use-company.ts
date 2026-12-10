"use client";
/**
 * Live Firestore hooks for the signed-in user's company and sites. Writes go straight to
 * Firestore with the client SDK; firestore.rules only allow the owner (company id === uid).
 */
import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { converters, db } from "@/lib/db/client";
import { paths } from "@/lib/db/collections";
import type { Company, Site } from "@/types/domain";
import { useAuth } from "@/components/auth/auth-provider";
import { buildCompany, type CompanyInput } from "./company-form";

type Loadable<T> = { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; data: T };

const companyRef = (uid: string) => doc(db, paths.company(uid)).withConverter(converters.company);
const sitesRef = (uid: string) => collection(db, paths.sites(uid)).withConverter(converters.site);

/** `data` is null when the user has not set up a company yet. */
export function useCompany(): Loadable<Company | null> {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<Loadable<Company | null>>({ status: "loading" });
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      companyRef(uid),
      (snap) => setState({ status: "ready", data: snap.exists() ? snap.data() : null }),
      (error) => setState({ status: "error", error }),
    );
  }, [uid]);
  return state;
}

export function useSites(): Loadable<Site[]> {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<Loadable<Site[]>>({ status: "loading" });
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(sitesRef(uid), orderBy("name")),
      (snap) => setState({ status: "ready", data: snap.docs.map((d) => d.data()) }),
      (error) => setState({ status: "error", error }),
    );
  }, [uid]);
  return state;
}

/** First-time setup: the company and its first site in one atomic write. */
export async function createCompanyWithSite(
  uid: string,
  input: CompanyInput,
  site: { name: string; address?: string },
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(companyRef(uid), buildCompany(uid, input, new Date()));
  const siteRef = doc(sitesRef(uid));
  batch.set(siteRef, newSite(uid, siteRef.id, site.name, site.address));
  await batch.commit();
}

export async function renameCompany(uid: string, name: string): Promise<void> {
  await updateDoc(doc(db, paths.company(uid)), { name: name.trim() });
}

const newSite = (uid: string, id: string, name: string, address?: string): Site => {
  const trimmedAddress = address?.trim();
  return { id, companyId: uid, name: name.trim(), ...(trimmedAddress ? { address: trimmedAddress } : {}) };
};

export async function addSite(uid: string, name: string, address?: string): Promise<void> {
  const ref = doc(sitesRef(uid));
  await setDoc(ref, newSite(uid, ref.id, name, address));
}

export async function renameSite(uid: string, siteId: string, name: string): Promise<void> {
  await updateDoc(doc(db, paths.sites(uid), siteId), { name: name.trim() });
}
