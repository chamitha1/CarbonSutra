/**
 * Evaluation run for the three model features that can be scored (ticket B9).
 *   npm run eval               all stages
 *   npm run eval -- g1 g2      only the named stages (g1, g2, g4)
 * Needs GEMINI_API_KEY in .env.local. Inputs (see README, "Evaluation"):
 *   eval/docs/*              sample bills and receipts; git-ignored, never committed (PDPA)
 *   eval/ground-truth.csv    one row per file, hand-labelled
 *   eval/g4-questions.txt    one buyer-questionnaire question per line
 * Writes eval/results.md: counts and percentages only, no document content.
 * Run via the npm script: it enables the react-server condition so `server-only` imports load.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { adkRunner } from "../src/lib/agent/adk";
import { answerQuestionnaire, type AgentRunner } from "../src/lib/agent/answer";
import { acceptExtraction } from "../src/lib/ai/accept";
import { callGeminiG1 } from "../src/lib/ai/gemini-g1";
import { callGeminiG2 } from "../src/lib/ai/gemini-g2";
import { fixtureReport } from "../src/lib/fixtures";
import {
  G1_FIELD_NAMES,
  parseGroundTruth,
  scoreG1,
  scoreG2,
  scoreG4,
  type G1Run,
  type Tally,
} from "../src/lib/eval/score";

const EVAL_DIR = path.join(__dirname, "..", "eval");
const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};
const pct = ({ correct, scored }: Tally) => (scored === 0 ? "n/a" : `${((100 * correct) / scored).toFixed(1)}% (${correct}/${scored})`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Retries transient model errors (503 high demand, 429 rate limit) with a growing pause. */
async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts || !/\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED)\b/.test(String(e))) throw e;
      await sleep(10_000 * i);
    }
  }
}
const errMessage = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

async function runG1AndG2(report: string[], stages: Set<string>) {
  const truth = parseGroundTruth(await readFile(path.join(EVAL_DIR, "ground-truth.csv"), "utf8"));
  const runs: G1Run[] = [];
  const g2: { file: string; raw: unknown }[] = [];
  for (const row of truth) {
    const mimeType = MIME[path.extname(row.file).toLowerCase()];
    if (!mimeType) throw new Error(`Unsupported file type: ${row.file}`);
    try {
      const bytes = new Uint8Array(await readFile(path.join(EVAL_DIR, "docs", row.file)));
      const { raw } = await withRetry(() => callGeminiG1({ bytes, mimeType }));
      const accepted = acceptExtraction(raw);
      if (accepted.status === "invalid") {
        runs.push({ file: row.file, result: { kind: "failed", error: `invalid output: ${accepted.error}` } });
        // Nothing to classify: a G1 failure is reported under G1, not counted against G2.
      } else {
        runs.push({ file: row.file, result: { kind: "ok", fields: accepted.fields } });
        if (stages.has("g2")) g2.push({ file: row.file, raw: await withRetry(() => callGeminiG2(accepted.fields)).catch(() => null) });
      }
    } catch (e) {
      runs.push({ file: row.file, result: { kind: "failed", error: errMessage(e) } });
    }
    await sleep(4000); // stay under the free-tier request rate
  }

  if (stages.has("g1")) {
    const s = scoreG1(truth, runs);
    report.push(`## G1: field accuracy over ${truth.length} documents`, "", "| Field | Accuracy |", "|---|---|");
    for (const name of G1_FIELD_NAMES) if (s.perField[name]) report.push(`| ${name} | ${pct(s.perField[name])} |`);
    report.push(`| **all fields** | **${pct(s.overall)}** |`, "");
    if (s.failures.length) report.push("Failed files:", ...s.failures.map((f) => `- ${f}`), "");
  }
  if (stages.has("g2")) {
    const factorByFile = Object.fromEntries(truth.flatMap((r) => (r.factorId ? [[r.file, r.factorId]] : [])));
    const s = scoreG2(g2, factorByFile);
    report.push(
      "## G2: factor suggestion",
      "",
      `- Valid enum rate: ${((100 * s.valid) / Math.max(s.total, 1)).toFixed(1)}% (${s.valid}/${s.total}), target 100%`,
      `- Agrees with the labelled factor: ${pct(s.accuracy)}`,
      "",
    );
  }
}

async function runG4(report: string[]) {
  const questions = (await readFile(path.join(EVAL_DIR, "g4-questions.txt"), "utf8"))
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let rawReply: unknown = null;
  const capture: AgentRunner = {
    name: adkRunner.name,
    run: async (q, tools) => (rawReply = await adkRunner.run(q, tools)),
  };
  const final = await withRetry(() =>
    answerQuestionnaire(fixtureReport, questions.map((q, i) => `${i + 1}. ${q}`).join("\n"), capture),
  );
  const s = scoreG4(fixtureReport, rawReply, final);
  report.push(
    `## G4: questionnaire agent over ${questions.length} questions (${final.answers.length} answers returned)`,
    "",
    "| | Answered | Invented figures |",
    "|---|---|---|",
    `| Model reply, before the guard | ${s.raw.answered} | ${s.raw.invented} |`,
    `| Shown to the buyer | ${s.final.answered} (needs data: ${s.final.needsData}) | ${s.final.invented} |`,
    "",
    "Target: 10 or more answered and zero invented figures.",
    "",
  );
}

async function main() {
  const requested = process.argv.slice(2).filter((a) => ["g1", "g2", "g4"].includes(a));
  const stages = new Set(requested.length ? requested : ["g1", "g2", "g4"]);
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set (put it in .env.local)");
  const report = [
    "# Evaluation results",
    "",
    `Model: ${process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite"} · run ${new Date().toISOString().slice(0, 10)}`,
    "",
  ];
  // A failing stage is recorded in the report instead of discarding the stages that finished.
  const guarded = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      report.push(`## ${name}: did not complete`, "", errMessage(e), "");
    }
  };
  if (stages.has("g1") || stages.has("g2")) await guarded("G1/G2", () => runG1AndG2(report, stages));
  if (stages.has("g4")) await guarded("G4", () => runG4(report));
  const text = report.join("\n");
  console.log(text);
  await writeFile(path.join(EVAL_DIR, "results.md"), `${text}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
