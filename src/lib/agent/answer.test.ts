import { describe, expect, it, vi } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import { AgentOutputError, answerQuestionnaire, type AgentRunner } from "./answer";

const t = fixtureReport.totals;

/** A runner that calls the named tools, then returns `reply` as the model's JSON. */
const runner = (reply: unknown, calls: string[] = ["getTotals"]): AgentRunner => ({
  name: "adk",
  run: async (_questionnaire, tools) => {
    for (const c of calls) await tools[c as keyof typeof tools]();
    return reply;
  },
});
const one = (over: object) => ({
  answers: [{ question: "Q", status: "answered", answer: "x", toolCitations: ["getTotals"], ...over }],
});

describe("answerQuestionnaire", () => {
  it("keeps an answer whose figures all come from the report and states the runner", async () => {
    const reply = one({ answer: `Scope 1 was ${t.scope1} tCO2e and Scope 2 was ${t.scope2} tCO2e.` });
    const res = await answerQuestionnaire(fixtureReport, "Q", runner(reply));
    expect(res.runner).toBe("adk");
    expect(res.answers[0]).toMatchObject({ status: "answered", toolCitations: ["getTotals"] });
  });

  it("turns an answer with an invented figure into needs_data", async () => {
    const res = await answerQuestionnaire(fixtureReport, "Q", runner(one({ answer: "We emitted 17 tCO2e." })));
    expect(res.answers[0]).toMatchObject({ status: "needs_data", toolCitations: [] });
    expect(res.answers[0].answer).not.toContain("17");
    expect(res.answers[0].missing).toMatch(/17/);
  });

  it("allows figures from the methodology and factor sources", async () => {
    const f = fixtureReport.factorsUsed[0];
    const res = await answerQuestionnaire(
      fixtureReport,
      "Q",
      runner(one({ answer: `Factor value ${f.value} for ${f.year}.`, toolCitations: ["listFactorSources"] }), [
        "listFactorSources",
      ]),
    );
    expect(res.answers[0].status).toBe("answered");
  });

  it("turns an answered reply that cites a tool the agent never called into needs_data", async () => {
    const res = await answerQuestionnaire(fixtureReport, "Q", runner(one({ answer: `Total ${t.total}` }), []));
    expect(res.answers[0].status).toBe("needs_data");
  });

  it("turns an answered reply with no or unknown citations into needs_data", async () => {
    for (const toolCitations of [[], ["madeUpTool"]]) {
      const res = await answerQuestionnaire(fixtureReport, "Q", runner(one({ answer: "Yes", toolCitations })));
      expect(res.answers[0].status).toBe("needs_data");
    }
  });

  it("passes a model-declared needs_data answer through, without citations", async () => {
    const reply = one({ status: "needs_data", answer: "Not recorded.", toolCitations: ["listMissingData"], missing: "renewables" });
    const res = await answerQuestionnaire(fixtureReport, "Q", runner(reply, ["listMissingData"]));
    expect(res.answers[0]).toMatchObject({ status: "needs_data", missing: "renewables" });
  });

  it("number-checks a model-declared needs_data answer too", async () => {
    const reply = one({ status: "needs_data", answer: "Roughly 4,200 tCO2e, but exact data is unavailable.", toolCitations: [] });
    const res = await answerQuestionnaire(fixtureReport, "Q", runner(reply));
    expect(res.answers[0].answer).not.toContain("4,200");
    expect(res.answers[0].missing).toMatch(/4,200/);
  });

  it("throws AgentOutputError when the reply fails the G4 schema", async () => {
    await expect(answerQuestionnaire(fixtureReport, "Q", runner({ answers: "nope" }))).rejects.toBeInstanceOf(
      AgentOutputError,
    );
  });

  it("does not call the runner with anything but the questionnaire and read-only tools", async () => {
    const run = vi.fn().mockResolvedValue({ answers: [] });
    await answerQuestionnaire(fixtureReport, "the questions", { name: "adk", run });
    expect(run).toHaveBeenCalledWith("the questions", expect.objectContaining({ getTotals: expect.any(Function) }));
  });
});
