// B4: G1 live extraction. Fixture fallback only for local UI work (AUTH_DISABLED + no Gemini key).
import { handle, requireUser } from "@/lib/auth/server";
import { extractDocument } from "@/lib/ai/extract";
import { productionExtractDeps } from "@/lib/ai/deps";
import { fixtureExtractions } from "@/lib/fixtures";
import { ExtractRequestSchema, type ExtractResponse } from "@/types/api";

export const maxDuration = 60;

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const { sourceDocumentId } = ExtractRequestSchema.parse(await request.json());

  if (process.env.AUTH_DISABLED === "true" && !process.env.GEMINI_API_KEY) {
    const extraction =
      fixtureExtractions.find((e) => e.sourceDocumentId === sourceDocumentId) ?? fixtureExtractions[1];
    return Response.json({ extraction } satisfies ExtractResponse);
  }

  const outcome = await extractDocument(productionExtractDeps(), user.uid, sourceDocumentId);
  if (outcome.kind === "invalid") {
    // Document is now in the review queue; the UI offers manual entry.
    return Response.json({ error: "Extraction needs manual review", details: outcome.error }, { status: 422 });
  }
  return Response.json({ extraction: outcome.extraction } satisfies ExtractResponse);
});
