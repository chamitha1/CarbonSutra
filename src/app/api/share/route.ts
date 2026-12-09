// STUB (owner: Person A, ticket A8, an exception to B owning src/app/api).
// POST creates a share link; DELETE ?token=... revokes it.
import { handle, requireUser } from "@/lib/auth/server";
import { CreateShareRequestSchema, type CreateShareResponse, type RevokeShareResponse } from "@/types/api";

export const POST = handle(async (request) => {
  await requireUser(request);
  CreateShareRequestSchema.parse(await request.json());
  const token = "fixture-share-token-0123456789abcdef";
  const url = new URL(`/share/${token}`, request.url).toString();
  return Response.json({ token, url } satisfies CreateShareResponse, { status: 201 });
});

export const DELETE = handle(async (request) => {
  await requireUser(request);
  return Response.json({ revoked: true } satisfies RevokeShareResponse);
});
