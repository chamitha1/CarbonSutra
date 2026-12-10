/**
 * POST /api/upload: issues a short-lived client token so the browser uploads straight to
 * private Vercel Blob (Functions cap request bodies at 4.5 MB). Tokens are only issued for
 * paths inside the signed-in user's company. No onUploadCompleted: the client writes the
 * SourceDocument after the upload resolves.
 */
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { AuthError, handle, requireUser } from "@/lib/auth/server";
import { ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_BYTES, isOwnDocumentPath } from "@/lib/storage";

export const POST = handle(async (request) => {
  const { uid } = await requireUser(request);
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        // AUTH_DISABLED (local fixtures only) returns DEMO_UID while the browser still signs in with
        // its real uid, so locally the company segment of the path is taken as the owner.
        const owner = process.env.AUTH_DISABLED === "true" ? (pathname.split("/")[1] ?? "") : uid;
        if (!isOwnDocumentPath(owner, pathname)) throw new AuthError("Path not allowed");
        return {
          allowedContentTypes: [...ALLOWED_DOCUMENT_TYPES],
          maximumSizeInBytes: MAX_DOCUMENT_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    if (err instanceof AuthError) throw err;
    const message = err instanceof Error ? err.message : "Upload failed";
    // Hobby Blob stops writes when the quota is exceeded: surface that plainly (ADR 0002).
    const status = /quota|suspended|limit/i.test(message) ? 507 : 400;
    return Response.json({ error: status === 507 ? "Storage full" : message }, { status });
  }
});
