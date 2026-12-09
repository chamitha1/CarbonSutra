// STUB (owner: Person B, ticket B5). Returns a fixture until G2 is implemented.
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureClassification } from "@/lib/fixtures";
import { ClassifyRequestSchema, type ClassifyResponse } from "@/types/api";

export const POST = handle(async (request) => {
  await requireUser(request);
  ClassifyRequestSchema.parse(await request.json());
  return Response.json({ classification: fixtureClassification } satisfies ClassifyResponse);
});
