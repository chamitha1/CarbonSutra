"use client";

import { useCallback, useState } from "react";
import { cn } from "cn";
import { useSites } from "@/components/company/use-company";
import { formatUploadTime } from "@/components/documents/documents";
import { Button } from "@/components/ui/button";
import { ReviewForm } from "@/components/review/activity-form";
import { DocumentReview } from "@/components/review/document-review";
import { QUEUE_LABEL, emptyManualForm, type QueuedStatus } from "@/components/review/review-form";
import { useReviewQueue, type QueuedDocument } from "@/components/review/use-review";

/**
 * What is open below the queue. The document is kept as a snapshot so its confirmed result stays
 * on screen after it leaves the queue. `attempt` remounts a fresh manual form on each click.
 */
type Selection = { kind: "document"; document: QueuedDocument } | { kind: "manual"; attempt: number } | null;

/** Check uncertain extractions against the original and confirm them, or enter an activity by hand. */
export default function ReviewPage() {
  const sites = useSites();
  const [confirmedIds, setConfirmedIds] = useState<ReadonlySet<string>>(() => new Set());
  const queue = useReviewQueue(confirmedIds);
  const [selected, setSelected] = useState<Selection>(null);

  const markConfirmed = useCallback(
    (documentId: string) => setConfirmedIds((ids) => new Set(ids).add(documentId)),
    [],
  );
  const openManualEntry = () =>
    setSelected((s) => ({ kind: "manual", attempt: (s?.kind === "manual" ? s.attempt : 0) + 1 }));
  const selectedId = selected?.kind === "document" ? selected.document.id : null;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Review</h1>
          <p className="text-muted-foreground">
            Check the highlighted fields against the original, correct them and confirm. The engine computes
            the emissions.
          </p>
        </div>
        <Button variant="outline" onClick={openManualEntry}>
          Enter an activity manually
        </Button>
      </div>

      {(queue.status === "loading" || sites.status === "loading") && (
        <p className="text-muted-foreground text-sm">Loading review queue…</p>
      )}
      {(queue.status === "error" || sites.status === "error") && (
        <p role="alert" className="text-destructive text-sm">
          Could not load the review queue. Please refresh.
        </p>
      )}

      {queue.status === "ready" && sites.status === "ready" && (
        <>
          {queue.data.length === 0 ? (
            <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
              Nothing to confirm. Uploaded documents will appear here until someone confirms them.
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-lg border">
              {queue.data.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => setSelected({ kind: "document", document: d })}
                    aria-current={selectedId === d.id ? "true" : undefined}
                    className={cn(
                      "hover:bg-muted/50 flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-left text-sm",
                      selectedId === d.id && "bg-muted",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{d.fileName}</span>
                    <span className="text-muted-foreground">{d.siteName}</span>
                    <span className="text-muted-foreground whitespace-nowrap">
                      {formatUploadTime(d.uploadedAt)}
                    </span>
                    <QueueBadge status={d.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected?.kind === "document" && (
            <DocumentReview
              key={selected.document.id}
              document={selected.document}
              sites={sites.data}
              onConfirmed={markConfirmed}
            />
          )}

          {selected?.kind === "manual" && (
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">Manual entry</h2>
              <ReviewForm
                key={`manual-${selected.attempt}`}
                initial={emptyManualForm(sites.data.length === 1 ? sites.data[0].id : "")}
                sites={sites.data}
                source={null}
                extraction={null}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}

const QUEUE_TONE: Record<QueuedStatus, string> = {
  needs_review: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  extracted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  uploaded: "bg-muted text-muted-foreground",
  failed: "bg-destructive/10 text-destructive",
};

function QueueBadge({ status }: { status: QueuedStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        QUEUE_TONE[status],
      )}
    >
      {QUEUE_LABEL[status]}
    </span>
  );
}
