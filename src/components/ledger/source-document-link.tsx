"use client";

import { useState } from "react";
import { fetchDocumentBlob } from "@/components/documents/document-file";

/**
 * Opens the original document in a new tab. The file route needs the Bearer token, so a plain
 * link cannot work: the file is fetched and shown through a blob URL. Problems show inline, so
 * the user never loses their place on the ledger.
 */
export function SourceDocumentLink({ documentId, label }: { documentId: string; label: string }) {
  const [problem, setProblem] = useState<string | null>(null);

  async function open() {
    setProblem(null);
    // Opened synchronously from the click so the browser's popup blocker allows it.
    const tab = window.open("", "_blank");
    if (!tab) {
      setProblem("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
      return;
    }
    try {
      const url = URL.createObjectURL(await fetchDocumentBlob(documentId));
      tab.location.href = url;
      // The tab reads the blob as it loads; keep the URL alive long enough for a large PDF.
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
    } catch (e) {
      tab.close();
      setProblem(e instanceof Error ? e.message : "Could not open the document.");
    }
  }

  return (
    <span className="flex flex-col items-start">
      <button
        type="button"
        onClick={open}
        title={label}
        className="text-primary max-w-32 truncate text-left underline-offset-4 hover:underline"
      >
        {label}
      </button>
      {problem && (
        <span role="alert" className="text-destructive max-w-32 text-xs">
          {problem}
        </span>
      )}
    </span>
  );
}
