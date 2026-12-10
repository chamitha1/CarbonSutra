"use client";

import { cn } from "cn";
import { STATUS_DISPLAY, formatUploadTime, type DocumentRow, type StatusTone } from "./documents";

const TONE_CLASS: Record<StatusTone, string> = {
  neutral: "bg-muted text-muted-foreground",
  progress: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  warning: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  success: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  danger: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status }: { status: DocumentRow["status"] }) {
  const { label, tone } = STATUS_DISPLAY[status];
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASS[tone],
      )}
    >
      {label}
    </span>
  );
}

export function DocumentTable({ rows }: { rows: DocumentRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
        No documents yet. Upload your first electricity bill, fuel receipt or LPG invoice above.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-left">
          <tr>
            <th className="px-3 py-2 font-medium">File</th>
            <th className="px-3 py-2 font-medium">Site</th>
            <th className="px-3 py-2 font-medium">Uploaded</th>
            <th className="px-3 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t">
              <td className="max-w-64 truncate px-3 py-2" title={r.fileName}>
                {r.fileName}
              </td>
              <td className="px-3 py-2">{r.siteName}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatUploadTime(r.uploadedAt)}</td>
              <td className="px-3 py-2">
                <StatusBadge status={r.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
