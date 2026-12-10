import type { LedgerDisplayRow } from "./ledger";
import { SourceDocumentLink } from "./source-document-link";

export function LedgerTable({ rows }: { rows: LedgerDisplayRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
        No confirmed activities yet. Confirm a document in the review queue and it will appear here.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-xs">
        <thead className="bg-muted/50 text-muted-foreground text-left align-bottom">
          <tr>
            <th className="px-2.5 py-2 font-medium">Period</th>
            <th className="px-2.5 py-2 font-medium">Site</th>
            <th className="px-2.5 py-2 font-medium">Category</th>
            <th className="px-2.5 py-2 font-medium">Scope</th>
            <th className="px-2.5 py-2 text-right font-medium">Quantity</th>
            <th className="px-2.5 py-2 text-right font-medium">tCO2e</th>
            <th className="px-2.5 py-2 font-medium">Factor</th>
            <th className="px-2.5 py-2 font-medium">Source document</th>
            <th className="px-2.5 py-2 font-medium">Confirmed by</th>
            <th className="px-2.5 py-2 font-medium">Confirmed at</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t align-top">
              <td className="px-2.5 py-2">{r.period}</td>
              <td className="px-2.5 py-2">{r.siteName}</td>
              <td className="px-2.5 py-2">
                {r.category}
                {r.entryMethod === "manual" && (
                  <span className="bg-muted text-muted-foreground ml-2 rounded-full px-2 py-0.5 text-xs font-medium">
                    Manual
                  </span>
                )}
              </td>
              <td className="px-2.5 py-2 whitespace-nowrap">{r.scope}</td>
              <td className="px-2.5 py-2 text-right whitespace-nowrap tabular-nums">{r.quantity}</td>
              <td className="px-2.5 py-2 text-right tabular-nums">{r.tCO2e}</td>
              <td className="px-2.5 py-2 break-words [overflow-wrap:anywhere]">
                <a
                  href={r.factorSource.url}
                  target="_blank"
                  rel="noreferrer"
                  title={r.factorSource.title}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {r.factorLabel}
                </a>
              </td>
              <td className="px-2.5 py-2">
                {r.document ? (
                  <SourceDocumentLink documentId={r.document.id} label={r.document.label} />
                ) : (
                  <span className="text-muted-foreground">No document</span>
                )}
              </td>
              <td className="px-2.5 py-2 break-words [overflow-wrap:anywhere]">{r.confirmedBy}</td>
              <td className="px-2.5 py-2">{r.confirmedAt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
