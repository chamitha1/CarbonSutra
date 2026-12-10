"use client";

import { useState, type FormEvent } from "react";
import type { Site } from "@/types/domain";
import { ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_BYTES } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { validateUpload } from "./documents";
import { useUpload } from "./use-upload";

const MAX_MB = Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024));
const inputClass =
  "border-input bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm outline-none focus-visible:ring-2";

/** Choose a site and a bill or receipt, upload it to private storage and start extraction. */
export function UploadPanel({ sites }: { sites: Site[] }) {
  const { start, retryExtraction, busy, result } = useUpload();
  const [file, setFile] = useState<File | null>(null);
  const [siteId, setSiteId] = useState(() => (sites.length === 1 ? sites[0].id : ""));
  const [error, setError] = useState<string | null>(null);
  const [inputKey, setInputKey] = useState(0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validateUpload(file, siteId);
    setError(problem);
    if (problem) return;
    const r = await start(file, siteId);
    if (r && !r.ok) setError(r.error);
    if (r?.ok) {
      setFile(null);
      setInputKey((k) => k + 1); // clears the file input
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-card flex flex-col gap-4 rounded-lg border p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="upload-site" className="text-sm font-medium">
            Site
          </label>
          <select
            id="upload-site"
            className={inputClass}
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            disabled={busy}
          >
            <option value="">Choose a site…</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="upload-file" className="text-sm font-medium">
            Bill or receipt
          </label>
          <input
            key={inputKey}
            id="upload-file"
            type="file"
            accept={ALLOWED_DOCUMENT_TYPES.join(",")}
            className={`${inputClass} py-1.5 file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium`}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            disabled={busy}
          />
        </div>
      </div>
      <p className="text-muted-foreground text-xs">JPEG, PNG or PDF, up to {MAX_MB} MB.</p>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {result?.ok && !result.extractionError && (
        <p role="status" className="text-sm">
          Uploaded {result.document.fileName}. Extraction has started.
        </p>
      )}
      {result?.ok && result.extractionError && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <span>Uploaded {result.document.fileName}, but extraction could not start.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => retryExtraction(result.document.id)}
          >
            Retry extraction
          </Button>
        </div>
      )}

      <div>
        <Button type="submit" disabled={busy}>
          {busy ? "Uploading…" : "Upload"}
        </Button>
      </div>
    </form>
  );
}
