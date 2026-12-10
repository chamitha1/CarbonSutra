"use client";

import { useState } from "react";
import { cn } from "cn";
import { useSites } from "@/components/company/use-company";
import { StatusBadge } from "@/components/documents/document-table";
import { formatUploadTime } from "@/components/documents/documents";
import { Button } from "@/components/ui/button";
import { DocumentReview } from "@/components/review/document-review";
import { emptyManualForm } from "@/components/review/review-form";
import { ReviewForm } from "@/components/review/activity-form";
import { useReviewQueue } from "@/components/review/use-review";

type Selection = { kind: "document"; id: string } | { kind: "manual"; n: number } | null;

/** Check uncertain extractions against the original and confirm them, or enter an activity by hand. */
export default function ReviewPage() {
  const sites = useSites();
  const queue = useReviewQueue();
  const [selected, setSelected] = useState<Selection>(null);

  const selectedDoc =
    selected?.kind === "document" && queue.status === "ready"
      ? queue.data.find((d) => d.id === selected.id)
      : undefined;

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
        <Button
          variant="outline"
          onClick={() => setSelected((s) => ({ kind: "manual", n: (s?.kind === "manual" ? s.n : 0) + 1 }))}
        >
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
              Nothing to review. Documents with uncertain fields will appear here.
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-lg border">
              {queue.data.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => setSelected({ kind: "document", id: d.id })}
                    aria-current={selectedDoc?.id === d.id ? "true" : undefined}
                    className={cn(
                      "hover:bg-muted/50 flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-left text-sm",
                      selectedDoc?.id === d.id && "bg-muted",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{d.fileName}</span>
                    <span className="text-muted-foreground">{d.siteName}</span>
                    <span className="text-muted-foreground whitespace-nowrap">
                      {formatUploadTime(d.uploadedAt)}
                    </span>
                    <StatusBadge status={d.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selectedDoc && <DocumentReview key={selectedDoc.id} document={selectedDoc} sites={sites.data} />}

          {selected?.kind === "manual" && (
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">Manual entry</h2>
              <ReviewForm
                key={`manual-${selected.n}`}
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
