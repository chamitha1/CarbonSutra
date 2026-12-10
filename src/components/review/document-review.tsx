"use client";

import type { Site } from "@/types/domain";
import type { DocumentRow } from "@/components/documents/documents";
import { ReviewForm } from "./activity-form";
import { QUEUE_ENTRY_METHOD, emptyManualForm, formFromExtraction } from "./review-form";
import { useClassification, useDocumentFile, useExtraction, type QueuedDocument } from "./use-review";

/** The original bill or receipt, streamed from GET /api/documents/[id]/file to its owner only. */
export function DocumentPreview({ document }: { document: DocumentRow }) {
  const file = useDocumentFile(document.id);
  const isImage = document.mimeType.startsWith("image/");

  return (
    <div className="flex min-h-80 flex-col overflow-hidden rounded-lg border">
      <p className="bg-muted/50 truncate border-b px-3 py-2 text-xs" title={document.fileName}>
        <span className="font-medium">{document.fileName}</span>
        <span className="text-muted-foreground"> · {document.siteName}</span>
      </p>
      {file.status === "loading" && (
        <p className="text-muted-foreground m-auto p-6 text-sm">Loading the original…</p>
      )}
      {file.status === "error" && (
        <p role="alert" className="text-destructive m-auto p-6 text-center text-sm">
          {file.error.message} Check the fields against your paper copy.
        </p>
      )}
      {file.status === "ready" &&
        (isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob URL of a private file; next/image cannot load it
          <img
            src={file.data}
            alt={`Original of ${document.fileName}`}
            className="max-h-[75vh] w-full object-contain"
          />
        ) : (
          <iframe src={file.data} title={`Original of ${document.fileName}`} className="h-[75vh] w-full" />
        ))}
    </div>
  );
}

type Props = { document: QueuedDocument; sites: Site[]; onConfirmed: (documentId: string) => void };

const MANUAL_NOTICE: Record<QueuedDocument["status"], string> = {
  needs_review: "The AI could not read this document.",
  extracted: "The AI could not read this document.",
  uploaded: "This document has not been extracted.",
  failed: "Extraction failed for this document.",
};

/**
 * One queued document: the original beside its extracted fields, or manual entry where the
 * confirm route needs it (see QUEUE_ENTRY_METHOD) or extraction produced nothing. The form shows
 * at once; the factor suggestion fills in when classify answers.
 */
export function DocumentReview({ document, sites, onConfirmed }: Props) {
  const aiEntry = QUEUE_ENTRY_METHOD[document.status] === "ai";
  const extraction = useExtraction(document.id);
  const extractionId = aiEntry && extraction.status === "ready" ? (extraction.data?.id ?? null) : null;
  const suggestion = useClassification(extractionId);
  const confirmed = () => onConfirmed(document.id);

  let body;
  if (aiEntry && extraction.status === "loading") {
    body = <p className="text-muted-foreground text-sm">Loading extraction…</p>;
  } else if (aiEntry && extraction.status === "error") {
    body = (
      <p role="alert" className="text-destructive text-sm">
        Could not load this document&apos;s extraction. Please refresh.
      </p>
    );
  } else if (aiEntry && extraction.status === "ready" && extraction.data !== null) {
    body = (
      <ReviewForm
        key={`${document.id}-${extraction.data.id}`}
        initial={formFromExtraction(extraction.data, document.siteId, null)}
        sites={sites}
        source={{ sourceDocumentId: document.id, extractionId: extraction.data.id }}
        extraction={extraction.data}
        suggestion={suggestion}
        onConfirmed={confirmed}
        notice={
          document.status === "extracted" && (
            <p className="text-sm">
              Every field was read with high confidence. Check them against the original and confirm.
            </p>
          )
        }
      />
    );
  } else {
    body = (
      <ReviewForm
        key={`${document.id}-manual`}
        initial={emptyManualForm(document.siteId)}
        sites={sites}
        source={{ sourceDocumentId: document.id, extractionId: null }}
        extraction={null}
        onConfirmed={confirmed}
        notice={
          <p className="text-sm">
            {MANUAL_NOTICE[document.status]} Enter the activity from the original by hand.
          </p>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DocumentPreview document={document} />
      {body}
    </div>
  );
}
