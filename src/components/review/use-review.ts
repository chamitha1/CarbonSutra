"use client";
/**
 * Data for the review queue: the documents waiting for review, a document's latest extraction and
 * original file, the classify route's factor suggestion, and confirming an activity. Emissions are
 * never computed here: POST /api/activities runs the engine and we only display its tCO2e.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { authHeader, converters, db } from "@/lib/db/client";
import { paths } from "@/lib/db/collections";
import { G2ClassificationSchema, type G2Classification } from "@/types/ai";
import type { ClassifyResponse, CreateActivityRequest, Extraction } from "@/types/api";
import { ApiRequestError, apiFetch } from "@/components/auth/api";
import { useAuth } from "@/components/auth/auth-provider";
import { useDocuments } from "@/components/documents/use-documents";
import type { DocumentRow } from "@/components/documents/documents";
import type { Loadable } from "@/components/loadable";
import { confirmResult, type ConfirmResult } from "./review-form";

/**
 * Documents a person must check: low-confidence or invalid extractions, and failed ones.
 * `hiddenIds` are documents confirmed in this session, hidden until the server marks them confirmed,
 * so the same document cannot be confirmed twice.
 */
export function useReviewQueue(hiddenIds: ReadonlySet<string>): Loadable<DocumentRow[]> {
  const documents = useDocuments();
  return useMemo(() => {
    if (documents.status !== "ready") return documents;
    return {
      status: "ready",
      data: documents.data.filter(
        (d) => (d.status === "needs_review" || d.status === "failed") && !hiddenIds.has(d.id),
      ),
    };
  }, [documents, hiddenIds]);
}

/** The newest extraction for a document, or null when extraction produced none (go to manual entry). */
export function useExtraction(sourceDocumentId: string): Loadable<Extraction | null> {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ key: string; value: Loadable<Extraction | null> } | null>(null);

  useEffect(() => {
    if (!uid) return;
    const ref = collection(db, paths.extractions(uid)).withConverter(converters.extraction);
    return onSnapshot(
      query(ref, where("sourceDocumentId", "==", sourceDocumentId)),
      (snap) => {
        const newest = snap.docs
          .map((d) => d.data())
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        setState({ key: sourceDocumentId, value: { status: "ready", data: newest ?? null } });
      },
      (error) => setState({ key: sourceDocumentId, value: { status: "error", error } }),
    );
  }, [uid, sourceDocumentId]);

  return state?.key === sourceDocumentId ? state.value : { status: "loading" };
}

/** Suggestions already fetched this session, so re-selecting a document does not call Gemini again. */
const suggestionCache = new Map<string, G2Classification>();

/**
 * The classify route's factor suggestion, parsed with its Zod schema. `ready` with null means no
 * suggestion is available (the call failed or the answer did not parse): the reviewer picks the factor.
 */
export function useClassification(extractionId: string | null): Loadable<G2Classification | null> {
  const [state, setState] = useState<{ key: string; suggestion: G2Classification | null } | null>(null);

  useEffect(() => {
    if (!extractionId || suggestionCache.has(extractionId)) return;
    let cancelled = false;
    apiFetch<ClassifyResponse>("/api/classify", { method: "POST", body: JSON.stringify({ extractionId }) })
      .then((res) => {
        const parsed = G2ClassificationSchema.safeParse(res?.classification);
        if (parsed.success) suggestionCache.set(extractionId, parsed.data);
        if (!cancelled) setState({ key: extractionId, suggestion: parsed.success ? parsed.data : null });
      })
      .catch(() => {
        if (!cancelled) setState({ key: extractionId, suggestion: null });
      });
    return () => {
      cancelled = true;
    };
  }, [extractionId]);

  if (!extractionId) return { status: "ready", data: null };
  const cached = suggestionCache.get(extractionId);
  if (cached) return { status: "ready", data: cached };
  return state?.key === extractionId ? { status: "ready", data: state.suggestion } : { status: "loading" };
}

/**
 * The original file from GET /api/documents/[id]/file as a blob URL. The route needs the Bearer
 * token, so the file is fetched rather than linked; the URL is revoked when the document changes.
 */
export function useDocumentFile(documentId: string): Loadable<string> {
  const [state, setState] = useState<{ key: string; value: Loadable<string> } | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/file`, {
          headers: await authHeader(),
        });
        if (!res.ok) throw new Error(`The document could not be loaded (${res.status}).`);
        const blob = await res.blob();
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ key: documentId, value: { status: "ready", data: url } });
      } catch (e) {
        if (!cancelled) {
          setState({
            key: documentId,
            value: { status: "error", error: e instanceof Error ? e : new Error(String(e)) },
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [documentId]);

  return state?.key === documentId ? state.value : { status: "loading" };
}

/** POST /api/activities. Route errors and unparseable answers both come back as needs-review. */
export function useConfirmActivity() {
  const [busy, setBusy] = useState(false);
  const confirm = useCallback(async (body: CreateActivityRequest): Promise<ConfirmResult> => {
    setBusy(true);
    try {
      return confirmResult(
        await apiFetch<unknown>("/api/activities", { method: "POST", body: JSON.stringify(body) }),
      );
    } catch (e) {
      const message =
        e instanceof ApiRequestError
          ? `The server could not save this activity (${e.message}).`
          : "Network error.";
      return { kind: "needs-review", message: `${message} It stays in the review queue.` };
    } finally {
      setBusy(false);
    }
  }, []);
  return { confirm, busy };
}
