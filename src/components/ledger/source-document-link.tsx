"use client";

import { useState } from "react";
import { authHeader } from "@/lib/db/client";

/**
 * Opens the original document in a new tab. The file route needs the Bearer token, so a plain
 * link cannot work: the file is fetched and shown through a blob URL.
 */
export function SourceDocumentLink({ documentId, label }: { documentId: string; label: string }) {
  const [failed, setFailed] = useState(false);

  async function open() {
    setFailed(false);
    // Opened synchronously from the click so the browser's popup blocker allows it.
    const tab = window.open("", "_blank");
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/file`, {
        headers: await authHeader(),
      });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      tab?.close();
      setFailed(true);
    }
  }

  return (
    <span className="flex flex-col items-start">
      <button
        type="button"
        onClick={open}
        title={label}
        className="text-primary max-w-48 truncate text-left underline-offset-4 hover:underline"
      >
        {label}
      </button>
      {failed && (
        <span role="alert" className="text-destructive text-xs">
          Could not open the document.
        </span>
      )}
    </span>
  );
}
