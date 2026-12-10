import "server-only";
import { GoogleGenAI } from "@google/genai";
import { GeminiConfigError } from "./errors";
import { G3NarrativeSchema } from "@/types/ai";
import type { ReportData } from "@/types/api";

// Two attempts must fit inside the route's maxDuration (60s), so a stalled call still reaches the fallback.
const REQUEST_TIMEOUT_MS = 25_000;

const SYSTEM = `You draft one short paragraph (3 to 5 sentences) for a company's greenhouse gas report.
Use only the figures in the JSON the user sends. Copy each figure exactly as written, with every digit.
Never round, convert, add, subtract, compare, or compute anything. Never state a percentage, a change
over time or a ranking that needs arithmetic. Write counts such as "2 sites" as digits taken from the data.
Do not mention any other number, including dates other than the period given. Units are tonnes of CO2e (tCO2e).
Reply with JSON only: {"paragraph": string}.`;

/** The model sees computed totals and breakdowns only: no documents, no factors, no personal data. */
function promptFacts(report: ReportData) {
  return {
    company: report.company.name,
    period: report.period,
    totals_tCO2e: report.totals,
    bySite_tCO2e: report.bySite.map(({ siteName, scope1, scope2, total }) => ({ siteName, scope1, scope2, total })),
    byCategory: report.byCategory,
    missingData: report.missingData,
  };
}

/** On the retry, name the figures that were rejected so the model does not repeat them. */
const retryNote = (rejected?: string[]) =>
  rejected?.length
    ? `\n\nYour previous draft was rejected because it used figures that are not in the data: ${rejected.join(", ")}. Use only figures copied exactly from the data.`
    : "";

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
