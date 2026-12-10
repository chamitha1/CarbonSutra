import "server-only";
/** G2 model call: extracted fields → one factor id from the fixed enum (or "unclassifiable"). Output is validated by acceptClassification. */
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { G2ClassificationSchema, type G1Extraction } from "@/types/ai";

const PROMPT = `You classify one Sri Lankan utility bill, fuel receipt or LPG invoice into an emission factor.
Choose exactly one factorId from the schema enum, or "unclassifiable" if none clearly fits.
Guide: grid electricity in kWh/MWh -> LK_GRID_AVG; diesel for generators/boilers -> IPCC_DIESEL_STATIONARY;
diesel for vehicles -> IPCC_DIESEL_MOBILE; petrol for vehicles -> IPCC_PETROL_MOBILE; LPG in kg -> IPCC_LPG_STATIONARY.
If the fuel use (generator vs vehicle) is not evident, answer "unclassifiable". Give a one-sentence reason.
Never output emissions figures, numbers of tonnes, or unit conversions.`;

const g2Model = () => process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

export async function callGeminiG2(fields: G1Extraction): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  // Only what classification needs: the account number is never sent.
  const summary = {
    docType: fields.docType.value,
    supplier: fields.supplier.value,
    quantity: fields.quantity.value,
    unit: fields.unit.value,
  };
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: g2Model(),
    contents: [{ role: "user", parts: [{ text: `${PROMPT}\n\nDocument: ${JSON.stringify(summary)}` }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(G2ClassificationSchema),
      temperature: 0,
    },
  });
  try {
    return JSON.parse(response.text ?? "");
  } catch {
    console.warn("G2 response was not JSON");
    return null; // not JSON → acceptClassification returns unclassifiable → review
  }
}

