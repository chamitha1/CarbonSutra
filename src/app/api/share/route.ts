// A8 (owner: Person A, an exception to B owning src/app/api).
// POST creates a share link for a period; DELETE ?token=... revokes it. Both write an AuditEvent.
// Fixture fallback only for local UI work (AUTH_DISABLED + no Firebase service account).
import { handle, requireUser, useFixtures } from "@/lib/auth/server";
import { createShare, revokeShare } from "@/lib/share/share";
import { productionShareDeps } from "@/lib/share/deps";
import { CreateShareRequestSchema, type CreateShareResponse, type RevokeShareResponse } from "@/types/api";

const shareUrl = (token: string, request: Request) => new URL(`/share/${token}`, request.url).toString();

export const POST = handle(async (request) => {
  const user = await requireUser(request);
  const { period } = CreateShareRequestSchema.parse(await request.json());

  if (useFixtures()) {
    const token = "fixture-share-token-0123456789abcdef";
    return Response.json({ token, url: shareUrl(token, request) } satisfies CreateShareResponse, { status: 201 });
  }

  // One company per user: company id === the owner's uid.
  const { link } = await createShare(productionShareDeps(), user.uid, user.uid, period);
  return Response.json({ token: link.id, url: shareUrl(link.id, request) } satisfies CreateShareResponse, {
    status: 201,
  });
});

export const DELETE = handle(async (request) => {
  const user = await requireUser(request);
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return Response.json({ error: "Missing token" }, { status: 400 });

  if (useFixtures()) return Response.json({ revoked: true } satisfies RevokeShareResponse);

  const outcome = await revokeShare(productionShareDeps(), user.uid, user.uid, token);
  if (outcome.kind !== "revoke") {
    return Response.json({ error: outcome.error }, { status: outcome.kind === "not_found" ? 404 : 409 });
  }
  return Response.json({ revoked: true } satisfies RevokeShareResponse);
});
