import { describe, expect, it, vi } from "vitest";
import type { SourceDocument } from "@/types/domain";
import { documentKey } from "./index";
import { serveDocument, type ServeDocumentDeps } from "./serve";

const doc = (over: Partial<SourceDocument> = {}): SourceDocument => ({
  id: "d1",
  companyId: "u1",
  siteId: "s1",
  storagePath: documentKey("u1", "d1", "bill.pdf"),
  fileName: "bill.pdf",
  mimeType: "application/pdf",
  sha256: "x",
  status: "uploaded",
  uploadedBy: "u1",
  uploadedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

function deps(docs: SourceDocument[]): ServeDocumentDeps & { read: ReturnType<typeof vi.fn> } {
  return {
    getDocument: async (companyId, id) => docs.find((d) => d.companyId === companyId && d.id === id) ?? null,
    read: vi.fn(async () => ({ bytes: new Uint8Array([1, 2, 3]), mimeType: "application/pdf" })),
  };
}

describe("serveDocument", () => {
  it("returns the bytes to the owner", async () => {
    const r = await serveDocument(deps([doc()]), "u1", "d1");
    expect(r).toEqual({ kind: "ok", bytes: new Uint8Array([1, 2, 3]), mimeType: "application/pdf", fileName: "bill.pdf" });
  });

  it("returns not_found for another company's document without reading the store", async () => {
    const d = deps([doc()]);
    expect(await serveDocument(d, "u2", "d1")).toEqual({ kind: "not_found" });
    expect(d.read).not.toHaveBeenCalled();
  });

  it("returns not_found for an unknown id", async () => {
    expect(await serveDocument(deps([doc()]), "u1", "nope")).toEqual({ kind: "not_found" });
  });

  it("rejects ids with traversal characters", async () => {
    const d = deps([doc()]);
    expect(await serveDocument(d, "u1", "../u2")).toEqual({ kind: "not_found" });
    expect(await serveDocument(d, "u1", "a/b")).toEqual({ kind: "not_found" });
  });

  it("refuses a record whose storagePath points outside the owner's folder", async () => {
    const d = deps([doc({ storagePath: documentKey("u2", "d9", "secret.pdf") })]);
    expect(await serveDocument(d, "u1", "d1")).toEqual({ kind: "not_found" });
    expect(d.read).not.toHaveBeenCalled();
  });

  it("returns not_found when the blob is missing", async () => {
    const d = deps([doc()]);
    d.read.mockRejectedValueOnce(new Error("gone"));
    expect(await serveDocument(d, "u1", "d1")).toEqual({ kind: "not_found" });
  });
});
