// STUB (owner: Person B, ticket B4). Returns a fixture until G1 is implemented.
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureExtractions } from "@/lib/fixtures";
import { ExtractRequestSchema, type ExtractResponse } from "@/types/api";

export const POST = handle(async (request) => {
  await requireUser(request);
  const { sourceDocumentId } = ExtractRequestSchema.parse(await request.json());
  const extraction =
    fixtureExtractions.find((e) => e.sourceDocumentId === sourceDocumentId) ?? fixtureExtractions[1];
  return Response.json({ extraction } satisfies ExtractResponse);
});
