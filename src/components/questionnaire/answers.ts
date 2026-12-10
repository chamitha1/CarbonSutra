/** Labels and copy text for the questionnaire answers (pure, so they can be unit-tested). */
import type { AgentResponse } from "@/types/api";

export type Answer = AgentResponse["answers"][number];

export function runnerLabel(runner: AgentResponse["runner"]): string {
  return runner === "adk" ? "Google ADK" : "Function calling";
}

const STATUS: Record<Answer["status"], { label: string; badgeClass: string }> = {
  answered: { label: "Answered", badgeClass: "bg-emerald-100 text-emerald-900" },
  needs_data: { label: "Needs data", badgeClass: "bg-amber-100 text-amber-900" },
};

export const statusLabel = (status: Answer["status"]) => STATUS[status].label;
export const statusBadgeClass = (status: Answer["status"]) => STATUS[status].badgeClass;

/** Plain text for pasting into the buyer's form. Tool names are for us, so they are left out. */
export function formatAnswerForCopy(a: Answer): string {
  const lines = [`Q: ${a.question}`, `A: ${a.answer}`];
  if (a.missing) lines.push(`Missing data: ${a.missing}`);
  return lines.join("\n");
}

export function formatAllForCopy(answers: Answer[]): string {
  return answers.map(formatAnswerForCopy).join("\n\n");
}
