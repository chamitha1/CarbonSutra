"use client";
/**
 * Binds runUpload to private Vercel Blob (via the /api/upload token route), Firestore and
 * /api/extract.
 */
import { useCallback, useState } from "react";
import { upload } from "@vercel/blob/client";
import { collection, doc, setDoc } from "firebase/firestore";
import { authHeader, converters, db } from "@/lib/db/client";
import { paths } from "@/lib/db/collections";
import { apiFetch } from "@/components/auth/api";
import { useAuth } from "@/components/auth/auth-provider";
import type { ExtractRequest, ExtractResponse } from "@/types/api";
import { runUpload, type UploadDeps, type UploadResult } from "./upload-flow";

function realDeps(companyId: string): UploadDeps {
  const documents = collection(db, paths.documents(companyId)).withConverter(converters.document);
  return {
    newDocumentId: () => doc(documents).id,
    putFile: async (storagePath, file) => {
      await upload(storagePath, file, {
        access: "private",
        handleUploadUrl: "/api/upload",
        headers: await authHeader(),
        contentType: file.type,
      });
    },
    saveDocument: (d) => setDoc(doc(documents, d.id), d),
    requestExtraction: async (sourceDocumentId) => {
      await apiFetch<ExtractResponse>("/api/extract", {
        method: "POST",
        body: JSON.stringify({ sourceDocumentId } satisfies ExtractRequest),
      });
    },
    now: () => new Date(),
  };
}

export function useUpload() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);

  const start = useCallback(
    async (file: File | null, siteId: string) => {
      if (!user) return;
      setBusy(true);
      setResult(null);
      // One company per user: company id === uid.
      const r = await runUpload(realDeps(user.uid), { file, siteId, companyId: user.uid, uid: user.uid });
      setResult(r);
      setBusy(false);
      return r;
    },
    [user],
  );

  /** Re-sends a stored document to /api/extract after the first call failed. */
  const retryExtraction = useCallback(
    async (sourceDocumentId: string) => {
      if (!user) return;
      setBusy(true);
      try {
        await realDeps(user.uid).requestExtraction(sourceDocumentId);
        setResult((r) => (r?.ok ? { ok: true, document: r.document } : r));
      } catch (err) {
        const extractionError = err instanceof Error ? err.message : String(err);
        setResult((r) => (r?.ok ? { ...r, extractionError } : r));
      } finally {
        setBusy(false);
      }
    },
    [user],
  );

  return { start, retryExtraction, busy, result };
}
