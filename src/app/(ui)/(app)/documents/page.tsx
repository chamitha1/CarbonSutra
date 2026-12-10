"use client";

import { useSites } from "@/components/company/use-company";
import { DocumentTable } from "@/components/documents/document-table";
import { UploadPanel } from "@/components/documents/upload-panel";
import { useDocuments } from "@/components/documents/use-documents";

/** Upload bills and receipts, and follow each document's processing status. */
export default function DocumentsPage() {
  const sites = useSites();
  const documents = useDocuments();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
        <p className="text-muted-foreground">
          Upload CEB/LECO electricity bills, fuel receipts and LPG invoices. We read each one and send it to
          review.
        </p>
      </div>

      {sites.status === "ready" && <UploadPanel sites={sites.data} />}
      {sites.status === "loading" && <p className="text-muted-foreground text-sm">Loading sites…</p>}
      {sites.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load your sites.
        </p>
      )}

      {documents.status === "loading" && <p className="text-muted-foreground text-sm">Loading documents…</p>}
      {documents.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load your documents. Please refresh.
        </p>
      )}
      {documents.status === "ready" && <DocumentTable rows={documents.data} />}
    </section>
  );
}
