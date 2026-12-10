import "server-only";
/** G1 model call: image/PDF + JSON-schema structured output. Output is validated by acceptExtraction. */
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { G1ExtractionSchema } from "@/types/ai";

const PROMPT = `You read Sri Lankan utility bills, fuel receipts and LPG invoices (English, Sinhala or Tamil).
Extract the fields in the schema. For every field give your own confidence from 0 to 1.
Use null as the value (with low confidence) when a field is not visible. Never guess.
Dates are ISO YYYY-MM-DD. quantity is the consumed amount in the stated unit.
Do not compute emissions or convert units.`;

export const g1Model = () => process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

export async function callGeminiG1(input: {
  bytes: Uint8Array;
  mimeType: string;
}): Promise<{ raw: unknown; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey });
  const model = g1Model();
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          { text: PROMPT },
          { inlineData: { mimeType: input.mimeType, data: Buffer.from(input.bytes).toString("base64") } },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(G1ExtractionSchema),
      temperature: 0,
    },
  });
  const text = response.text;
  if (!text) throw new Error("Gemini returned no text");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null; // not JSON → acceptExtraction reports invalid → review
  }
  return { raw, model };
}
