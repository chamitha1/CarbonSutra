// STUB (owner: Person B, ticket B7). Returns a fixture until G3 + the number check exist.
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureNarrative } from "@/lib/fixtures";
import { NarrativeRequestSchema, type NarrativeResponse } from "@/types/api";

export const POST = handle(async (request) => {
  await requireUser(request);
  NarrativeRequestSchema.parse(await request.json());
  return Response.json(fixtureNarrative satisfies NarrativeResponse);
});
