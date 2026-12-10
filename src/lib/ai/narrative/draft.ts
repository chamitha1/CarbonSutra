import "server-only";
import { GoogleGenAI } from "@google/genai";
import { GeminiConfigError } from "./errors";
import { tidy } from "./tidy";
import { G3NarrativeSchema } from "@/types/ai";
import type { ReportData } from "@/types/api";

// Two attempts must fit inside the route's maxDuration (60s), so a stalled call still reaches the fallback.
const REQUEST_TIMEOUT_MS = 25_000;

const SYSTEM = `You draft one short paragraph (3 to 5 sentences) for a company's greenhouse gas report.
Use only the figures in the JSON the user sends. Copy each figure exactly as written, with every digit.
Never round, convert, add, subtract, compare, or compute anything. Never state a percentage, a change
over time or a ranking that needs arithmetic. Write counts such as "2 sites" as digits taken from the data.
Write the period exactly as two ISO dates from the data, for example 2025-04-01 to 2026-03-31, and name scopes as "Scope 1" and "Scope 2".
Do not mention any other number, date, year or quarter. Units are tonnes of CO2e (tCO2e).
Reply with JSON only: {"paragraph": string}.`;

/** The model sees computed totals and breakdowns only: no documents, no factors, no personal data. */
function promptFacts(report: ReportData) {
  const t = report.totals;
  return {
    company: report.company.name,
    period: report.period,
    siteCount: report.bySite.length,
    totals_tCO2e: { scope1: tidy(t.scope1), scope2: tidy(t.scope2), total: tidy(t.total) },
    bySite_tCO2e: report.bySite.map((s) => ({
      siteName: s.siteName,
      scope1: tidy(s.scope1),
      scope2: tidy(s.scope2),
      total: tidy(s.total),
    })),
    byCategory: report.byCategory.map((c) => ({ ...c, quantity: tidy(c.quantity), tCO2e: tidy(c.tCO2e) })),
    missingData: report.missingData,
  };
}

/** On the retry, name the figures that were rejected so the model does not repeat them. */
const retryNote = (rejected?: string[]) => {
  const safe = (rejected ?? []).filter((r) => /^[\p{Nd}\p{L}.,]{1,20}$/u.test(r));
  return safe.length
    ? `\n\nYour previous draft was rejected because it used figures that are not in the data: ${safe.join(", ")}. Use only figures copied exactly from the data.`
    : "";
};

/** One Gemini call. Throws on transport errors; returns null when the reply fails its schema. */
export async function draftNarrative(report: ReportData, rejected?: string[]): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiConfigError("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: REQUEST_TIMEOUT_MS } });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
    contents: JSON.stringify(promptFacts(report)) + retryNote(rejected),
    config: {
      systemInstruction: SYSTEM,
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object",
        properties: { paragraph: { type: "string" } },
        required: ["paragraph"],
      },
      temperature: 0.2,
    },
  });
  let raw: unknown;
  try {
    raw = JSON.parse(response.text ?? "");
  } catch {
    return null;
  }
  const parsed = G3NarrativeSchema.safeParse(raw);
  return parsed.success ? parsed.data.paragraph : null;
}
