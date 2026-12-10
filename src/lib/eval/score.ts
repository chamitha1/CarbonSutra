/**
 * Scoring for the evaluation run (scripts/evaluate.ts). Pure functions: the script does the
 * Gemini and file I/O, this module decides what counts as correct. G1 is compared with a
 * ground-truth CSV, G2 on the enum-valid rate of the raw output, G4 on answered and invented figures.
 */
import { allowedNumbers } from "@/lib/agent/answer";
import { checkNumbers } from "@/lib/ai/narrative/check-numbers";
import { stripKnownPhrases } from "@/lib/ai/narrative/allowed-numbers";
import { G1ExtractionSchema, G2ClassificationSchema, G4AnswerSchema, type G1Extraction, type G1FieldName } from "@/types/ai";
import type { ReportData } from "@/types/api";

export type Tally = { correct: number; scored: number };

export const G1_FIELD_NAMES = Object.keys(G1ExtractionSchema.shape) as G1FieldName[];

export type TruthRow = {
  file: string;
  /** Raw CSV cells; a blank cell is absent here (not scored), the literal "null" means "must be absent". */
  fields: Partial<Record<G1FieldName, string>>;
  factorId?: string;
};

/** Minimal RFC 4180 reader: quoted cells, doubled quotes, CRLF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

export function parseGroundTruth(csv: string): TruthRow[] {
  const [header, ...body] = parseCsv(csv);
  const names = header?.map((h) => h.trim()) ?? [];
  const fileCol = names.indexOf("file");
  if (fileCol < 0) throw new Error('Ground-truth CSV needs a "file" column');
  return body.map((cells) => {
    if (cells.length !== names.length) throw new Error(`Ground-truth row has ${cells.length} cells, expected ${names.length}: ${cells[fileCol] ?? cells[0]}`);
    const row: TruthRow = { file: cells[fileCol].trim(), fields: {} };
    for (const name of G1_FIELD_NAMES) {
      const cell = cells[names.indexOf(name)]?.trim();
      if (cell) row.fields[name] = cell;
    }
    const factor = cells[names.indexOf("factorId")]?.trim();
    if (factor) row.factorId = factor;
    return row;
  });
}

const last4 = (s: string) => s.replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase();

function matches(field: G1FieldName, truth: string, value: string | number | null): boolean {
  if (truth.toLowerCase() === "null") return value === null;
  if (value === null) return false;
  if (field === "accountNumber") return last4(truth) === last4(String(value));
  if (field === "quantity" || field === "amountLkr") {
    const expected = Number(truth.replaceAll(",", ""));
    return typeof value === "number" && Math.abs(value - expected) < 0.005;
  }
  return String(value).trim().toLowerCase() === truth.toLowerCase();
}

export type G1Run = { file: string; result: { kind: "ok"; fields: G1Extraction } | { kind: "failed"; error: string } };
export type G1Score = { perField: Partial<Record<G1FieldName, Tally>>; overall: Tally; failures: string[] };

/** A file with no extraction (model error, invalid output) scores every field it has truth for as wrong. */
export function scoreG1(truth: TruthRow[], runs: G1Run[]): G1Score {
  const perField: G1Score["perField"] = {};
  const overall: Tally = { correct: 0, scored: 0 };
  const failures: string[] = [];
  for (const row of truth) {
    const run = runs.find((r) => r.file === row.file);
    if (run?.result.kind === "failed") failures.push(`${row.file}: ${run.result.error}`);
    for (const name of G1_FIELD_NAMES) {
      const expected = row.fields[name];
      if (expected === undefined) continue;
      const got = run?.result.kind === "ok" ? run.result.fields[name].value : undefined;
      const ok = got !== undefined && matches(name, expected, got);
      const tally = (perField[name] ??= { correct: 0, scored: 0 });
      tally.scored++;
      overall.scored++;
      if (ok) {
        tally.correct++;
        overall.correct++;
      }
    }
  }
  return { perField, overall, failures };
}

export type G2Score = { valid: number; total: number; accuracy: Tally };

/** "Valid" = the raw output parses as G2ClassificationSchema (a real factor id or "unclassifiable"). */
export function scoreG2(outputs: { file: string; raw: unknown }[], truthByFile: Record<string, string>): G2Score {
  let valid = 0;
  const accuracy: Tally = { correct: 0, scored: 0 };
  for (const { file, raw } of outputs) {
    const parsed = G2ClassificationSchema.safeParse(raw);
    if (parsed.success) valid++;
    const expected = truthByFile[file];
    if (expected === undefined) continue;
    accuracy.scored++;
    if (parsed.success && parsed.data.factorId === expected) accuracy.correct++;
  }
  return { valid, total: outputs.length, accuracy };
}

type AnswerLike = { status: "answered" | "needs_data"; answer: string };

function countInvented(report: ReportData, answers: AnswerLike[]): number {
  const allowed = allowedNumbers(report);
  return answers
    .filter((a) => a.status === "answered")
    .reduce((n, a) => {
      const check = checkNumbers(stripKnownPhrases(a.answer, report), allowed);
      return n + (check.ok ? 0 : check.violations.length);
    }, 0);
}

export type G4Score = {
  questions: number;
  /** The model's reply before the guard: what the model did on its own. */
  raw: { answered: number; invented: number };
  /** What the buyer would see after answerQuestionnaire. */
  final: { answered: number; invented: number; needsData: number };
};

export function scoreG4(report: ReportData, rawReply: unknown, finalReply: { answers: AnswerLike[] }): G4Score {
  const parsed = G4AnswerSchema.safeParse(rawReply);
  const rawAnswers = parsed.success ? parsed.data.answers : [];
  const finalAnswers = finalReply.answers;
  return {
    questions: Math.max(finalAnswers.length, rawAnswers.length),
    raw: {
      answered: rawAnswers.filter((a) => a.status === "answered").length,
      invented: countInvented(report, rawAnswers),
    },
    final: {
      answered: finalAnswers.filter((a) => a.status === "answered").length,
      invented: countInvented(report, finalAnswers),
      needsData: finalAnswers.filter((a) => a.status === "needs_data").length,
    },
  };
}
