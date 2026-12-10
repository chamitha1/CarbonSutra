import type { NarrativeResponse, ReportData } from "@/types/api";
import { allowedNumbersFor } from "./allowed-numbers";
import { checkNumbers } from "./check-numbers";
import { fallbackNarrative } from "./fallback";

const MAX_ATTEMPTS = 2; // first draft + one retry

/**
 * G3: ask the model for a paragraph, accept it only if every figure is in the computed totals.
 * A failed check, a bad reply or a model error counts as a failed attempt; after the retry
 * the totals-only fallback is returned. Never throws because of the model.
 */
export async function generateNarrative(
  report: ReportData,
  draft: (report: ReportData) => Promise<string | null>,
): Promise<NarrativeResponse> {
  const allowed = allowedNumbersFor(report);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const paragraph = await draft(report);
      if (paragraph && checkNumbers(paragraph, allowed).ok) {
        return { paragraph, source: "gemini", totals: report.totals };
      }
    } catch (error) {
      console.error("G3 narrative draft failed", error); // treated as a failed attempt
    }
  }
  return { paragraph: fallbackNarrative(report), source: "fallback", totals: report.totals };
}
