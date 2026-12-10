"use client";

import { ExportCsvButton } from "@/components/ledger/export-csv-button";
import { LedgerTable } from "@/components/ledger/ledger-table";
import { formatPeriod, toLedgerDisplayRows } from "@/components/ledger/ledger";
import { useLedger } from "@/components/ledger/use-ledger";

/** Every confirmed activity with its evidence, factor, confirmer and timestamp, plus the audit CSV. */
export default function LedgerPage() {
  const ledger = useLedger();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Ledger</h1>
          <p className="text-muted-foreground max-w-2xl">
            Every confirmed activity with its source document, emission factor and version, confirmer and
            timestamp. Export the audit trail as CSV.
          </p>
          {ledger.status === "ready" && (
            <p className="text-sm font-medium">
              Period: {formatPeriod(ledger.data.period.start, ledger.data.period.end)}
            </p>
          )}
        </div>
        {ledger.status === "ready" && <ExportCsvButton ledger={ledger.data} />}
      </div>

      {ledger.status === "loading" && <p className="text-muted-foreground text-sm">Loading the ledger…</p>}
      {ledger.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load the ledger. Please refresh.
        </p>
      )}
      {ledger.status === "ready" && <LedgerTable rows={toLedgerDisplayRows(ledger.data.rows)} />}
    </section>
  );
}
