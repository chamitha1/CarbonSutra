import { describe, expect, it } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import type { G1Extraction } from "@/types/ai";
import { parseGroundTruth, scoreG1, scoreG2, scoreG4 } from "./score";

const HEADER = "file,docType,supplier,accountNumber,periodStart,periodEnd,quantity,unit,amountLkr,language,factorId";

describe("parseGroundTruth", () => {
  it("reads rows, quoted commas and CRLF; blank cells are not scored", () => {
    const rows = parseGroundTruth(
      `${HEADER}\r\nceb-01.jpg,electricity_bill,"CEB, Colombo",,2026-01-01,2026-01-31,"1,200",kWh,,en,LK_GRID_AVG\r\n`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].file).toBe("ceb-01.jpg");
    expect(rows[0].fields).toEqual({
      docType: "electricity_bill",
      supplier: "CEB, Colombo",
      periodStart: "2026-01-01",
      periodEnd: "2026-01-31",
      quantity: "1,200",
      unit: "kWh",
      language: "en",
    });
    expect(rows[0].factorId).toBe("LK_GRID_AVG");
  });

  it("rejects a file without a file column", () => {
    expect(() => parseGroundTruth("a,b\n1,2")).toThrow(/file/);
  });
});

const field = <T>(value: T | null, confidence = 0.9) => ({ value, confidence });
const extraction = (over: Partial<G1Extraction> = {}): G1Extraction => ({
  docType: field("electricity_bill"),
  supplier: field("CEB"),
  accountNumber: field("****4821"),
  periodStart: field("2026-01-01"),
  periodEnd: field("2026-01-31"),
  quantity: field(1200),
  unit: field("kWh"),
  amountLkr: field(54000),
  language: field("en"),
  ...over,
});

describe("scoreG1", () => {
  const truth = parseGroundTruth(
    `${HEADER}\nceb-01.jpg,electricity_bill,ceb,4821,2026-01-01,2026-01-31,1200,kWh,null,en,`,
  );

  it("counts matches per field, ignoring case, numeric format and account-number masking", () => {
    const r = scoreG1(truth, [{ file: "ceb-01.jpg", result: { kind: "ok", fields: extraction({ amountLkr: field(null) }) } }]);
    expect(r.overall).toEqual({ correct: 9, scored: 9 });
    expect(r.perField.quantity).toEqual({ correct: 1, scored: 1 });
  });

  it("counts a wrong value, and every scored field of a failed extraction, as incorrect", () => {
    const wrong = scoreG1(truth, [{ file: "ceb-01.jpg", result: { kind: "ok", fields: extraction({ quantity: field(1210) }) } }]);
    expect(wrong.perField.quantity).toEqual({ correct: 0, scored: 1 });
    const failed = scoreG1(truth, [{ file: "ceb-01.jpg", result: { kind: "failed", error: "boom" } }]);
    expect(failed.overall).toEqual({ correct: 0, scored: 9 });
    expect(failed.failures).toEqual(["ceb-01.jpg: boom"]);
  });

  it("treats a truth of null as 'must be absent'", () => {
    const r = scoreG1(truth, [{ file: "ceb-01.jpg", result: { kind: "ok", fields: extraction({ amountLkr: field(54000) }) } }]);
    expect(r.perField.amountLkr).toEqual({ correct: 0, scored: 1 });
  });
});

describe("scoreG2", () => {
  it("measures the enum-valid rate on raw output and accuracy where truth is known", () => {
    const outputs = [
      { file: "a", raw: { factorId: "LK_GRID_AVG", reason: "grid" } },
      { file: "b", raw: { factorId: "unclassifiable", reason: "unclear" } },
      { file: "c", raw: { factorId: "MADE_UP", reason: "x" } },
      { file: "d", raw: null },
    ];
    const r = scoreG2(outputs, { a: "LK_GRID_AVG", b: "IPCC_DIESEL_MOBILE" });
    expect(r.valid).toBe(2);
    expect(r.total).toBe(4);
    expect(r.accuracy).toEqual({ correct: 1, scored: 2 });
  });
});

describe("scoreG4", () => {
  const t = fixtureReport.totals;
  const raw = {
    answers: [
      { question: "Q1", status: "answered", answer: `Total ${t.total} tCO2e.`, toolCitations: ["getTotals"] },
      { question: "Q2", status: "answered", answer: "We emitted 17 tCO2e.", toolCitations: ["getTotals"] },
      { question: "Q3", status: "needs_data", answer: "No data.", toolCitations: [] },
    ],
  };

  it("counts answered entries and invented figures in the raw reply, and again after the guard", () => {
    const final = {
      answers: [raw.answers[0], { ...raw.answers[1], status: "needs_data", answer: "Needs data", toolCitations: [] }, raw.answers[2]],
    };
    const r = scoreG4(fixtureReport, raw, final as never);
    expect(r.questions).toBe(3);
    expect(r.raw).toEqual({ answered: 2, invented: 1 });
    expect(r.final).toEqual({ answered: 1, invented: 0, needsData: 2 });
  });

  it("counts a reply that is not valid G4 JSON as zero answered", () => {
    const r = scoreG4(fixtureReport, null, { answers: [] });
    expect(r.raw).toEqual({ answered: 0, invented: 0 });
  });
});

describe("parseGroundTruth row length", () => {
  it("names the file when a row has the wrong number of cells", () => {
    expect(() => parseGroundTruth(`${HEADER}\nceb-01.jpg,electricity_bill`)).toThrow(/ceb-01/);
  });
});
