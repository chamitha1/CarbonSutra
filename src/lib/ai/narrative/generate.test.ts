import { describe, expect, it, vi } from "vitest";
import { fixtureReport } from "@/lib/fixtures";
import { GeminiConfigError } from "./errors";
import { allowedNumbersFor, stripKnownPhrases } from "./allowed-numbers";
import { checkNumbers } from "./check-numbers";
import { fallbackNarrative } from "./fallback";
import { generateNarrative } from "./generate";

const GOOD = "Scope 1 emissions were 0.6525 tCO2e and Scope 2 emissions were 0.53025 tCO2e.";
const INVENTED = "Emissions rose by 17 tCO2e.";

describe("generateNarrative", () => {
  it("returns the model's paragraph when it passes the number check, with the totals it was checked against", async () => {
    const draft = vi.fn().mockResolvedValue(GOOD);
    const result = await generateNarrative(fixtureReport, draft);
    expect(result).toEqual({ paragraph: GOOD, source: "gemini", totals: fixtureReport.totals });
    expect(draft).toHaveBeenCalledTimes(1);
  });

  it("retries once, telling the model which figures were rejected, and accepts a passing retry", async () => {
    const draft = vi.fn().mockResolvedValueOnce(INVENTED).mockResolvedValueOnce(GOOD);
    const result = await generateNarrative(fixtureReport, draft);
    expect(result.source).toBe("gemini");
    expect(draft).toHaveBeenCalledTimes(2);
    expect(draft).toHaveBeenNthCalledWith(1, fixtureReport, undefined);
    expect(draft).toHaveBeenNthCalledWith(2, fixtureReport, ["17"]);
  });

  it("falls back to the totals-only paragraph after two failed checks, and never calls the model a third time", async () => {
    const draft = vi.fn().mockResolvedValue(INVENTED);
    const result = await generateNarrative(fixtureReport, draft);
    expect(result.source).toBe("fallback");
    expect(result.totals).toEqual(fixtureReport.totals);
    expect(result.paragraph).toContain("1.18275");
    expect(draft).toHaveBeenCalledTimes(2);
  });

  it("treats a schema-invalid reply (null) and a transport error as failed attempts", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const draft = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("503"));
    const result = await generateNarrative(fixtureReport, draft);
    expect(result.source).toBe("fallback");
    expect(draft).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it("does not hide a configuration error behind the fallback, and does not retry it", async () => {
    const draft = vi.fn().mockRejectedValue(new GeminiConfigError("GEMINI_API_KEY is not set"));
    await expect(generateNarrative(fixtureReport, draft)).rejects.toThrow("GEMINI_API_KEY is not set");
    expect(draft).toHaveBeenCalledTimes(1);
  });

  it("does not let date parts or scope numbers excuse invented figures: 3% and 4 sites", async () => {
    const draft = vi.fn().mockResolvedValue("Emissions rose 3% and 4 sites missed targets, in Scope 1.");
    const result = await generateNarrative(fixtureReport, draft);
    expect(result.source).toBe("fallback");
  });

  it("accepts the period as ISO dates, Scope 1 and 2 labels, and the real site count", async () => {
    const text =
      "From 2025-04-01 to 2026-03-31, Ceylon Demo Textiles recorded 1.18275 tCO2e across 2 sites: " +
      "0.6525 tCO2e in Scope 1 and 0.53025 tCO2e in Scope 2.";
    const result = await generateNarrative(fixtureReport, async () => text);
    expect(result.source).toBe("gemini");
  });

  it("rejects a blank paragraph", async () => {
    const result = await generateNarrative(fixtureReport, async () => "   ");
    expect(result.source).toBe("fallback");
  });

  it("the fallback paragraph itself passes the number check, even when totals carry float noise", async () => {
    const noisy = { ...fixtureReport, totals: { scope1: 0.1, scope2: 0.2, total: 0.1 + 0.2 } };
    const result = await generateNarrative(noisy, async () => null);
    expect(result.source).toBe("fallback");
    expect(result.paragraph).toContain("0.3 tCO2e");
    expect(result.paragraph).not.toContain("0.30000000000000004");
  });

  it("the fallback template passes the same number check the model output must pass", () => {
    const text = stripKnownPhrases(fallbackNarrative(fixtureReport), fixtureReport);
    expect(checkNumbers(text, allowedNumbersFor(fixtureReport))).toEqual({ ok: true });
  });

  it("the fallback passes the check for a one-site, one-category report (no accidental 2 in the data)", () => {
    const small = {
      ...fixtureReport,
      bySite: fixtureReport.bySite.slice(0, 1),
      byCategory: fixtureReport.byCategory.slice(0, 1),
      activityCount: 1,
      missingData: [],
    };
    const text = stripKnownPhrases(fallbackNarrative(small), small);
    expect(checkNumbers(text, allowedNumbersFor(small))).toEqual({ ok: true });
  });

  it("accepts \"Scope 1 and 2\" and \"Scopes 1, 2\" as labels", async () => {
    const small = { ...fixtureReport, bySite: fixtureReport.bySite.slice(0, 1), byCategory: [], activityCount: 1 };
    const text = "Total Scope 1 and 2 emissions were 1.18275 tCO2e (Scopes 1, 2 combined).";
    expect((await generateNarrative(small, async () => text)).source).toBe("gemini");
  });

  it("accepts a total with more than 10 significant digits when the model copies the tidied value", async () => {
    const precise = { ...fixtureReport, totals: { scope1: 6.0, scope2: 6.345678901234, total: 12.345678901234 } };
    const text = "Total emissions were 12.3456789 tCO2e.";
    expect((await generateNarrative(precise, async () => text)).source).toBe("gemini");
  });
});
