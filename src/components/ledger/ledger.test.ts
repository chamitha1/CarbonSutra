import { describe, expect, it } from "vitest";
import { fixtureLedgerRows } from "@/lib/fixtures";
import { auditCsvFileName, toLedgerDisplayRows } from "./ledger";

const rowById = (id: string) => fixtureLedgerRows.find((r) => r.id === id)!;

describe("auditCsvFileName", () => {
  it("names the export after the reporting period", () => {
    expect(auditCsvFileName({ start: "2025-04-01", end: "2026-03-31" })).toBe(
      "carbonsutra-audit-2025-04-01_2026-03-31.csv",
    );
  });
});

describe("toLedgerDisplayRows", () => {
  it("formats a row's site, category, quantity, emissions, factor and confirmation for display", () => {
    const [row] = toLedgerDisplayRows([rowById("act-diesel-apr")]);

    expect(row).toMatchObject({
      id: "act-diesel-apr",
      siteName: "Kandy Factory",
      category: "Diesel (stationary)",
      scope: "Scope 1",
      quantity: "200 L",
      tCO2e: "0.54",
      factorLabel: "IPCC_DIESEL_STATIONARY · fixture",
      confirmedBy: "demo-user",
      confirmedAt: "10 Dec 2026, 03:00",
    });
  });

  it("shows the period as a date range, or one date when it is a single day", () => {
    const [month, day] = toLedgerDisplayRows([rowById("act-ceb-apr"), rowById("act-diesel-apr")]);

    expect(month.period).toBe("1 Apr 2025 – 30 Apr 2025");
    expect(day.period).toBe("12 Apr 2025");
  });

  it("references the source document, or none for a manual entry without one", () => {
    const withFile = rowById("act-ceb-apr");
    const noFileName = { ...rowById("act-lpg-apr"), sourceFileName: null };
    const manual = { ...rowById("act-diesel-apr"), sourceDocumentId: null, sourceFileName: null };

    const [a, b, c] = toLedgerDisplayRows([withFile, noFileName, manual]);

    expect(a.document).toEqual({ id: "doc-ceb-apr", label: "ceb-apr-2025.jpg" });
    expect(b.document).toEqual({ id: "doc-lpg-apr", label: "Source document" });
    expect(c.document).toBeNull();
  });

  it("carries the entry method, so a manual entry is marked even when it has a source document", () => {
    const manualWithDocument = rowById("act-diesel-apr");
    const aiRow = rowById("act-ceb-apr");

    const [manual, ai] = toLedgerDisplayRows([manualWithDocument, aiRow]);

    expect(manualWithDocument.sourceDocumentId).not.toBeNull();
    expect(manual.entryMethod).toBe("manual");
    expect(manual.document).not.toBeNull();
    expect(ai.entryMethod).toBe("ai");
  });

  it("links the factor to its citation", () => {
    const [row] = toLedgerDisplayRows([rowById("act-ceb-apr")]);

    expect(row.factorSource).toEqual({
      title: rowById("act-ceb-apr").factorSourceTitle,
      url: rowById("act-ceb-apr").factorSourceUrl,
    });
  });
});
