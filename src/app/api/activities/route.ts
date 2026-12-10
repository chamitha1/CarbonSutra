// B5: confirm a reviewed extraction. The engine computes tCO2e; the client never sends it.
// Fixture fallback only for local UI work (AUTH_DISABLED + no Gemini key), same as /api/extract.
import { handle, requireUser } from "@/lib/auth/server";
import { confirmActivity } from "@/lib/engine/confirm";
import { productionConfirmDeps } from "@/lib/engine/deps";
import { fixtureActivities } from "@/lib/fixtures";
import { CreateActivityRequestSchema, type CreateActivityResponse } from "@/types/api";

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const body = CreateActivityRequestSchema.parse(await request.json());

  if (process.env.NODE_ENV !== "production" && process.env.AUTH_DISABLED === "true" && !process.env.GEMINI_API_KEY) {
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
  }

  const outcome = await confirmActivity(productionConfirmDeps(), user.uid, user.uid, body);
  if (outcome.kind === "rejected") return Response.json({ error: outcome.error }, { status: outcome.status });
  return Response.json({ activity: outcome.activity } satisfies CreateActivityResponse, { status: 201 });
});
