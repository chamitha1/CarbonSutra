// STUB (owner: Person B, tickets B3/B8). Returns a fixture until the G4 agent exists.
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureAgentAnswer } from "@/lib/fixtures";
import { AgentRequestSchema, type AgentResponse } from "@/types/api";

export const POST = handle(async (request) => {
  await requireUser(request);
  AgentRequestSchema.parse(await request.json());
  return Response.json({ ...fixtureAgentAnswer, runner: "adk" } satisfies AgentResponse);
});
