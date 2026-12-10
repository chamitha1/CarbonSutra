/** Labels and copy text for the questionnaire answers (pure, so they can be unit-tested). */
import type { AgentResponse } from "@/types/api";

type Answer = AgentResponse["answers"][number];

export function runnerLabel(runner: AgentResponse["runner"]): string {
  return runner === "adk" ? "Google ADK" : "Function calling";
}

export function statusLabel(status: Answer["status"]): string {
  return status === "answered" ? "Answered" : "Needs data";
}

/** Plain text for pasting into the buyer's form. Tool names are for us, so they are left out. */
export function formatAnswerForCopy(a: Answer): string {
  const lines = [`Q: ${a.question}`, `A: ${a.answer}`];
  if (a.missing) lines.push(`Missing data: ${a.missing}`);
  return lines.join("\n");
}

export function formatAllForCopy(answers: Answer[]): string {
  return answers.map(formatAnswerForCopy).join("\n\n");
}
