import { describe, expect, it } from "vitest";
import type { AgentResponse } from "@/types/api";
import { formatAllForCopy, formatAnswerForCopy, runnerLabel, statusLabel } from "./answers";

type Answer = AgentResponse["answers"][number];

const answered: Answer = {
  question: "What are your Scope 2 emissions?",
  status: "answered",
  answer: "Scope 2 emissions were 12.3 tCO2e.",
  toolCitations: ["getTotals"],
};
const needsData: Answer = {
  question: "Do you have renewable energy certificates?",
  status: "needs_data",
  answer: "We cannot answer this from the ledger yet.",
  toolCitations: [],
  missing: "Renewable energy certificate records.",
};

describe("formatAnswerForCopy", () => {
  it("copies the question and its answer", () => {
    expect(formatAnswerForCopy(answered)).toBe(
      "Q: What are your Scope 2 emissions?\nA: Scope 2 emissions were 12.3 tCO2e.",
    );
  });

  it("adds the missing-data note when the answer needs data", () => {
    expect(formatAnswerForCopy(needsData)).toBe(
      "Q: Do you have renewable energy certificates?\n" +
        "A: We cannot answer this from the ledger yet.\n" +
        "Missing data: Renewable energy certificate records.",
    );
  });
});

describe("formatAllForCopy", () => {
  it("separates answers with a blank line", () => {
    expect(formatAllForCopy([answered, needsData])).toBe(
      `${formatAnswerForCopy(answered)}\n\n${formatAnswerForCopy(needsData)}`,
    );
  });
});

describe("labels", () => {
  it("names the runner that answered", () => {
    expect(runnerLabel("adk")).toBe("Google ADK");
    expect(runnerLabel("function-calling")).toBe("Function calling");
  });

  it("names each status", () => {
    expect(statusLabel("answered")).toBe("Answered");
    expect(statusLabel("needs_data")).toBe("Needs data");
  });
});
