"use client";

import { Button } from "@/components/ui/button";
import type { LedgerResponse } from "@/types/api";
import { ledgerToCsv } from "./csv";
import { auditCsvFileName } from "./ledger";

/** Downloads the audit trail for the period (SLSSA 5000) as a CSV file. */
export function ExportCsvButton({ ledger }: { ledger: LedgerResponse }) {
  function download() {
    // Leading BOM so Excel reads the UTF-8 text (Sinhala/Tamil site names) correctly.
    const blob = new Blob(["﻿", ledgerToCsv(ledger.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = auditCsvFileName(ledger.period);
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="outline" onClick={download} disabled={ledger.rows.length === 0}>
      Export audit CSV
    </Button>
  );
}
