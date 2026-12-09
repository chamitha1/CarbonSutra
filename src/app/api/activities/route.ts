// STUB (owner: Person B, ticket B5). The real version runs the engine to compute tCO2e and
// writes the Activity + AuditEvent. The client never computes emissions.
import { handle, requireUser } from "@/lib/auth/server";
import { fixtureActivities } from "@/lib/fixtures";
import { CreateActivityRequestSchema, type CreateActivityResponse } from "@/types/api";

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const body = CreateActivityRequestSchema.parse(await request.json());
  const now = new Date().toISOString();
  const activity = {
    ...fixtureActivities[0],
    ...body,
    id: `act-stub-${Date.now()}`,
    companyId: user.uid,
    confirmedBy: user.uid,
    confirmedAt: now,
    createdAt: now,
  };
  return Response.json({ activity } satisfies CreateActivityResponse, { status: 201 });
});
