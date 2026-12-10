// B5: G2 classification. Fixture fallback only for local UI work (AUTH_DISABLED + no Gemini key).
import { handle, requireUser } from "@/lib/auth/server";
import { classifyExtraction } from "@/lib/ai/classify";
import { productionClassifyDeps } from "@/lib/ai/deps";
import { fixtureClassification } from "@/lib/fixtures";
import { ClassifyRequestSchema, type ClassifyResponse } from "@/types/api";

export const maxDuration = 60;

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const { extractionId } = ClassifyRequestSchema.parse(await request.json());

  if (process.env.AUTH_DISABLED === "true" && !process.env.GEMINI_API_KEY) {
    return Response.json({ classification: fixtureClassification } satisfies ClassifyResponse);
  }

  const classification = await classifyExtraction(productionClassifyDeps(), user.uid, extractionId);
  return Response.json({ classification } satisfies ClassifyResponse);
});
