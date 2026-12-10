"use client";

import type { Site } from "@/types/domain";
import type { DocumentRow } from "@/components/documents/documents";
import { emptyManualForm, formFromExtraction } from "./review-form";
import { ReviewForm } from "./activity-form";
import { useClassification, useExtraction } from "./use-review";

/**
 * Placeholder until GET /api/documents/[id]/file exists (Person B). The original stays in the
 * private document store; we never link to it directly.
 */
export function DocumentPreview({ document }: { document: DocumentRow }) {
  return (
    <div className="bg-muted/30 flex min-h-80 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center">
      <p className="text-sm font-medium break-all">{document.fileName}</p>
      <p className="text-muted-foreground text-xs">
        {document.siteName} · {document.mimeType}
      </p>
      <p className="text-muted-foreground max-w-64 text-xs">
        The original will show here once the document viewer is connected.
      </p>
    </div>
  );
}

/** One queued document: the original beside its extracted fields, or manual entry if extraction failed. */
export function DocumentReview({ document, sites }: { document: DocumentRow; sites: Site[] }) {
  const extraction = useExtraction(document.id);
  const extractionId = extraction.status === "ready" ? (extraction.data?.id ?? null) : null;
  const classification = useClassification(extractionId);

  let body;
  if (extraction.status === "loading" || classification.status === "loading") {
    body = <p className="text-muted-foreground text-sm">Loading extraction…</p>;
  } else if (extraction.status === "error") {
    body = (
      <p role="alert" className="text-destructive text-sm">
        Could not load this document&apos;s extraction. Please refresh.
      </p>
    );
  } else if (extraction.data === null) {
    body = (
      <ReviewForm
        key={`${document.id}-manual`}
        initial={emptyManualForm(document.siteId)}
        sites={sites}
        source={{ sourceDocumentId: document.id, extractionId: null }}
        extraction={null}
        notice={
          <p className="text-sm">
            The AI could not read this document. Enter the activity from the original by hand.
          </p>
        }
      />
    );
  } else {
    body = (
      <ReviewForm
        key={`${document.id}-${extraction.data.id}`}
        initial={formFromExtraction(extraction.data, document.siteId, classification.suggestion)}
        sites={sites}
        source={{ sourceDocumentId: document.id, extractionId: extraction.data.id }}
        extraction={extraction.data}
        notice={
          classification.status === "failed" && (
            <p className="text-sm">No factor suggestion is available. Choose the factor yourself.</p>
          )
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
