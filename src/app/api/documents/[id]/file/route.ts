/**
 * GET /api/documents/[id]/file: streams a private source document to its signed-in owner so the
 * review screen can show it beside the extracted fields. Other users get 404, never the file.
 * Owner-only auth uses the Bearer token, so the UI fetches this and shows it via a blob URL.
 */
import { handle, requireUser } from "@/lib/auth/server";
import { adminConverters, adminDb } from "@/lib/db/admin";
import { paths } from "@/lib/db/collections";
import { serveDocument } from "@/lib/storage/serve";
import { blobDocumentStore } from "@/lib/storage/blob";

export const GET = handle(async (request, ctx: { params: Promise<{ id: string }> }) => {
  const { uid } = await requireUser(request);
  const { id } = await ctx.params;

  const result = await serveDocument(
    {
      async getDocument(companyId, docId) {
        const snap = await adminDb()
          .collection(paths.documents(companyId))
          .doc(docId)
          .withConverter(adminConverters.document)
          .get();
        return snap.exists ? (snap.data() ?? null) : null;
      },
      read: (p) => blobDocumentStore.read(p),
    },
    uid,
    id,
  );
  if (result.kind === "not_found") return Response.json({ error: "Not found" }, { status: 404 });

  return new Response(result.bytes as BodyInit, {
    headers: {
      "Content-Type": result.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(result.fileName)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
