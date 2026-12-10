import { describe, expect, it } from "vitest";
import { fixtureLedgerRows } from "@/lib/fixtures";
import { ledgerToCsv } from "./csv";

const HEADER = [
  "activity_id",
  "period_start",
  "period_end",
  "site",
  "scope",
  "category",
  "entry_method",
  "quantity",
  "unit",
  "tco2e",
  "factor_id",
  "factor_version",
  "factor_source_url",
  "source_document_id",
  "source_document_url",
  "source_file_name",
  "confirmed_by",
  "confirmed_at",
].join(",");

describe("ledgerToCsv", () => {
  it("writes the SLSSA 5000 audit fields for a ledger row under a header", () => {
    const row = fixtureLedgerRows.find((r) => r.id === "act-ceb-apr")!;

    const [header, line, ...rest] = ledgerToCsv([row]).split("\r\n");
    const cells = line.split(",");
    const cell = (column: string) => cells[header.split(",").indexOf(column)];

    expect(header).toBe(HEADER);
    expect(rest).toEqual([""]); // RFC 4180: every record ends with CRLF
    expect(cell("activity_id")).toBe("act-ceb-apr");
    expect(cell("source_document_id")).toBe("doc-ceb-apr");
    expect(cell("factor_id")).toBe("LK_GRID_AVG");
    expect(cell("factor_version")).toBe("fixture");
    expect(cell("confirmed_by")).toBe(row.confirmedBy);
    expect(cell("confirmed_at")).toBe(row.confirmedAt);
  });

  it("quotes a value that contains a comma", () => {
    const row = { ...fixtureLedgerRows[0], siteName: "Colombo, HQ" };

    const [, line] = ledgerToCsv([row]).split("\r\n");

    expect(line).toContain(',"Colombo, HQ",');
  });

  it("quotes a value that contains a double quote and doubles the quote", () => {
    const row = { ...fixtureLedgerRows[0], siteName: 'The "Annex" Plant' };

    const [, line] = ledgerToCsv([row]).split("\r\n");

    expect(line).toContain(',"The ""Annex"" Plant",');
  });

  it("quotes a value that contains a line break so the record stays whole", () => {
    const lf = { ...fixtureLedgerRows[0], siteName: "Colombo\nHQ" };
    const crlf = { ...fixtureLedgerRows[1], siteName: "Kandy\r\nFactory" };

    const csv = ledgerToCsv([lf, crlf]);

    expect(csv).toContain(',"Colombo\nHQ",');
    expect(csv).toContain(',"Kandy\r\nFactory",');
  });

  it("gives each row's source document as the owner-only file path", () => {
    const withDocument = { ...fixtureLedgerRows[0], sourceDocumentId: "doc-ceb-apr" };
    const withoutDocument = { ...fixtureLedgerRows[1], sourceDocumentId: null, sourceFileName: null };

    const [header, first, second] = ledgerToCsv([withDocument, withoutDocument]).split("\r\n");
    const column = header.split(",").indexOf("source_document_url");

    expect(first.split(",")[column]).toBe("/api/documents/doc-ceb-apr/file");
    expect(second.split(",")[column]).toBe("");
  });

  it("marks how each row was entered, including a manual entry that has a source document", () => {
    const manualWithDocument = fixtureLedgerRows.find((r) => r.id === "act-diesel-apr")!;
    const aiRow = fixtureLedgerRows.find((r) => r.id === "act-ceb-apr")!;

    const [header, manual, ai] = ledgerToCsv([manualWithDocument, aiRow]).split("\r\n");
    const column = header.split(",").indexOf("entry_method");

    expect(manual.split(",")[column]).toBe("manual");
    expect(manual).toContain("/api/documents/doc-diesel-apr/file");
    expect(ai.split(",")[column]).toBe("ai");
  });

  it("writes only the header for an empty ledger", () => {
    expect(ledgerToCsv([])).toBe(`${HEADER}\r\n`);
  });

  it("leaves the document cells empty for a row without a source document", () => {
    const row = { ...fixtureLedgerRows[1], sourceDocumentId: null, sourceFileName: null };

    const [header, line] = ledgerToCsv([row]).split("\r\n");
    const cells = line.split(",");
    const cell = (column: string) => cells[header.split(",").indexOf(column)];

    expect(cell("source_document_id")).toBe("");
    expect(cell("source_file_name")).toBe("");
    expect(line).not.toContain("null");
    expect(cells).toHaveLength(HEADER.split(",").length);
  });
});
