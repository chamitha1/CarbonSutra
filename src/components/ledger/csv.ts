import { documentFilePath } from "@/components/documents/documents";
import type { LedgerRow } from "@/types/api";

const COLUMNS: { header: string; value: (row: LedgerRow) => string }[] = [
  { header: "activity_id", value: (r) => r.id },
  { header: "period_start", value: (r) => r.periodStart },
  { header: "period_end", value: (r) => r.periodEnd },
  { header: "site", value: (r) => r.siteName },
  { header: "scope", value: (r) => String(r.scope) },
  { header: "category", value: (r) => r.category },
  { header: "entry_method", value: (r) => r.entryMethod },
  { header: "quantity", value: (r) => String(r.quantity) },
  { header: "unit", value: (r) => r.unit },
  { header: "tco2e", value: (r) => String(r.tCO2e) },
  { header: "factor_id", value: (r) => r.factorId },
  { header: "factor_version", value: (r) => r.factorVersion },
  { header: "factor_source_url", value: (r) => r.factorSourceUrl },
  { header: "source_document_id", value: (r) => r.sourceDocumentId ?? "" },
  {
    header: "source_document_url",
    value: (r) => (r.sourceDocumentId ? documentFilePath(r.sourceDocumentId) : ""),
  },
  { header: "source_file_name", value: (r) => r.sourceFileName ?? "" },
  { header: "confirmed_by", value: (r) => r.confirmedBy },
  { header: "confirmed_at", value: (r) => r.confirmedAt },
];

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Audit-trail CSV of ledger rows (SLSSA 5000). Records end with CRLF. */
export function ledgerToCsv(rows: LedgerRow[]): string {
  const lines = [
    COLUMNS.map((c) => c.header).join(","),
    ...rows.map((row) => COLUMNS.map((c) => escapeCell(c.value(row))).join(",")),
  ];
  return lines.map((l) => `${l}\r\n`).join("");
}
