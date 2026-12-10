"use client";
/**
 * Live list of the signed-in user's source documents, joined with site names. Status changes
 * written server-side (extracting, needs review, ...) arrive through the snapshot listener.
 */
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { converters, db } from "@/lib/db/client";
import { paths } from "@/lib/db/collections";
import type { SourceDocument } from "@/types/domain";
import { useAuth } from "@/components/auth/auth-provider";
import { useSites } from "@/components/company/use-company";
import { toDocumentRows, type DocumentRow } from "./documents";

type Loadable<T> = { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; data: T };

export function useDocuments(): Loadable<DocumentRow[]> {
  const { user } = useAuth();
  const uid = user?.uid;
  const sites = useSites();
  const [docs, setDocs] = useState<Loadable<SourceDocument[]>>({ status: "loading" });

  useEffect(() => {
    if (!uid) return;
    const ref = collection(db, paths.documents(uid)).withConverter(converters.document);
    return onSnapshot(
      query(ref, orderBy("uploadedAt", "desc")),
      (snap) => setDocs({ status: "ready", data: snap.docs.map((d) => d.data()) }),
      (error) => setDocs({ status: "error", error }),
    );
  }, [uid]);

  return useMemo(() => {
    if (docs.status === "error") return docs;
    if (sites.status === "error") return sites;
    if (docs.status === "loading" || sites.status === "loading") return { status: "loading" };
    return { status: "ready", data: toDocumentRows(docs.data, sites.data) };
  }, [docs, sites]);
}
