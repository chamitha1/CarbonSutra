"use client";
/**
 * Data for the review queue: the documents waiting for review, a document's latest extraction,
 * the classify route's factor suggestion, and confirming an activity. Emissions are never
 * computed here: POST /api/activities runs the engine and we only display its tCO2e.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { converters, db } from "@/lib/db/client";
import { paths } from "@/lib/db/collections";
import { G2ClassificationSchema, type G2Classification } from "@/types/ai";
import type { ClassifyResponse, CreateActivityRequest, Extraction } from "@/types/api";
import { ApiRequestError, apiFetch } from "@/components/auth/api";
import { useAuth } from "@/components/auth/auth-provider";
import { useDocuments } from "@/components/documents/use-documents";
import type { DocumentRow } from "@/components/documents/documents";
import { confirmResult, type ConfirmResult } from "./review-form";

type Loadable<T> = { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; data: T };

/** Documents a person must check: low-confidence or invalid extractions, and failed ones. */
export function useReviewQueue(): Loadable<DocumentRow[]> {
  const documents = useDocuments();
  return useMemo(() => {
    if (documents.status !== "ready") return documents;
    return {
      status: "ready",
      data: documents.data.filter((d) => d.status === "needs_review" || d.status === "failed"),
    };
  }, [documents]);
}

/** The newest extraction for a document, or null when extraction produced none (go to manual entry). */
export function useExtraction(sourceDocumentId: string | null): Loadable<Extraction | null> {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ key: string; value: Loadable<Extraction | null> } | null>(null);

  useEffect(() => {
    if (!uid || !sourceDocumentId) return;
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

  if (!sourceDocumentId) return { status: "ready", data: null };
  return state?.key === sourceDocumentId ? state.value : { status: "loading" };
}

/**
 * The classify route's factor suggestion, parsed with its Zod schema. A failed call or parse
 * gives no suggestion (the reviewer picks the factor), never an unchecked one.
 */
export function useClassification(extractionId: string | null): {
  status: "idle" | "loading" | "ready" | "failed";
  suggestion: G2Classification | null;
} {
  const [state, setState] = useState<{
    key: string;
    suggestion: G2Classification | null;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!extractionId) return;
    let cancelled = false;
    apiFetch<ClassifyResponse>("/api/classify", { method: "POST", body: JSON.stringify({ extractionId }) })
      .then((res) => {
        const parsed = G2ClassificationSchema.safeParse(res?.classification);
        if (!cancelled) {
          setState({
            key: extractionId,
            suggestion: parsed.success ? parsed.data : null,
            failed: !parsed.success,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ key: extractionId, suggestion: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [extractionId]);

  if (!extractionId) return { status: "idle", suggestion: null };
  if (state?.key !== extractionId) return { status: "loading", suggestion: null };
  return { status: state.failed ? "failed" : "ready", suggestion: state.suggestion };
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
