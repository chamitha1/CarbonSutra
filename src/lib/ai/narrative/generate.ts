import type { NarrativeResponse, ReportData } from "@/types/api";
import { allowedNumbersFor, stripKnownPhrases } from "./allowed-numbers";
import { checkNumbers } from "./check-numbers";
import { GeminiConfigError } from "./errors";
import { fallbackNarrative } from "./fallback";

const MAX_ATTEMPTS = 2; // first draft + one retry

/** `rejected` lists the figures the previous attempt used that are not in the data. */
export type Draft = (report: ReportData, rejected?: string[]) => Promise<string | null>;

/**
 * G3: ask the model for a paragraph, accept it only if every figure is in the computed totals.
 * A failed check, a bad reply or a transport error counts as a failed attempt; after the retry
 * the totals-only fallback is returned. A configuration error (no API key) is not retried and
 * not hidden: it propagates so a broken deploy fails loudly instead of serving only the template.
 */
export async function generateNarrative(report: ReportData, draft: Draft): Promise<NarrativeResponse> {
  const allowed = allowedNumbersFor(report);
  let rejected: string[] | undefined;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const paragraph = (await draft(report, rejected))?.trim();
      if (paragraph) {
        const check = checkNumbers(stripKnownPhrases(paragraph, report), allowed);
        if (check.ok) return { paragraph, source: "gemini", totals: report.totals };
        rejected = check.violations;
      }
    } catch (error) {
      if (error instanceof GeminiConfigError) throw error;
      console.error("G3 narrative draft failed", error); // treated as a failed attempt
    }
  }
  return { paragraph: fallbackNarrative(report), source: "fallback", totals: report.totals };
}
