/**
 * G4 route logic: runs a questionnaire through an injected agent runner (ADK, or Gemini function
 * calling), then enforces the hard rules on whatever comes back. The model's JSON is parsed with
 * G4AnswerSchema, and every "answered" entry must cite tools the agent really called and pass the
 * G3 number check against the report. Anything else becomes "needs_data": never a guess.
 */
import { allowedNumbersFor, stripKnownPhrases } from "@/lib/ai/narrative/allowed-numbers";
import { checkNumbers, extractFigures } from "@/lib/ai/narrative/check-numbers";
import { tidy } from "@/lib/ai/narrative/tidy";
import { G4AnswerSchema } from "@/types/ai";
import type { AgentResponse, ReportData } from "@/types/api";
import { TOOL_NAMES, reportTools, type AgentTools } from "./tools";

export type AgentRunner = {
  name: AgentResponse["runner"];
  /** Runs the model with `tools` and returns its raw JSON reply, unvalidated. */
  run(questionnaire: string, tools: AgentTools): Promise<unknown>;
};

/** The model's reply was not valid G4 JSON. Treated as "needs review": nothing is shown. */
export class AgentOutputError extends Error {}

/** Figures a tool result may legitimately put in an answer, beyond the report's totals. */
export function allowedNumbers(report: ReportData): number[] {
  const text = [
    report.methodology,
    ...report.factorsUsed.flatMap((f) => [f.version, f.gwpSet, f.sourceTitle, f.sourceLocator, f.unit]),
  ].join(" ");
  const factorValues = report.factorsUsed.flatMap((f) => [f.value, f.year]);
  const figures = extractFigures(text).map((f) => f.value);
  return [...allowedNumbersFor(report), ...[...factorValues, ...figures].flatMap((v) => [v, tidy(v)])];
}

/** Wraps the tools so we know which ones the agent really called. */
function recordCalls(tools: AgentTools): { tools: AgentTools; called: Set<string> } {
  const called = new Set<string>();
  const wrapped = Object.fromEntries(
    TOOL_NAMES.map((name) => [
      name,
      () => {
        called.add(name);
        return tools[name]();
      },
    ]),
  ) as AgentTools;
  return { tools: wrapped, called };
}

const needsData = (question: string, missing: string) => ({
  question,
  status: "needs_data" as const,
  answer: "Needs data: this could not be answered reliably from the computed results.",
  toolCitations: [],
  missing,
});

export async function answerQuestionnaire(
  report: ReportData,
  questionnaire: string,
  runner: AgentRunner,
): Promise<AgentResponse> {
  const { tools, called } = recordCalls(reportTools(report));
  const raw = await runner.run(questionnaire, tools);
  const parsed = G4AnswerSchema.safeParse(raw);
  if (!parsed.success) throw new AgentOutputError("The agent's reply did not match the answer schema");

  const allowed = allowedNumbers(report);
  const answers = parsed.data.answers.map((a) => {
    if (a.status === "needs_data") {
      // The model's own wording still reaches the buyer, so it gets the same number check.
      const text = stripKnownPhrases(`${a.answer} ${a.missing ?? ""}`, report);
      const check = checkNumbers(text, allowed);
      return check.ok ? a : needsData(a.question, `Figures not found in the report: ${check.violations.join(", ")}`);
    }
    const citations = [...new Set(a.toolCitations)];
    if (citations.length === 0 || citations.some((c) => !called.has(c))) {
      return needsData(a.question, "The answer did not cite a tool the agent used.");
    }
    const check = checkNumbers(stripKnownPhrases(a.answer, report), allowed);
    if (!check.ok) return needsData(a.question, `Figures not found in the report: ${check.violations.join(", ")}`);
    return { ...a, toolCitations: citations };
  });
  return { answers, runner: runner.name };
}
