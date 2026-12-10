import { describe, expect, it, vi } from "vitest";
import { extractDocument, type ExtractDeps, type CachedExtraction } from "./extract";
import type { DocumentStatus, SourceDocument } from "@/types/domain";
import { cebBill, lowConfidencePetrol } from "./__fixtures__/g1-responses";

const doc: SourceDocument = {
  id: "d1",
  companyId: "c1",
  siteId: "s1",
  storagePath: "companies/c1/documents/d1/bill.jpg",
  fileName: "bill.jpg",
  mimeType: "image/jpeg",
  sha256: "client-claimed",
  status: "uploaded",
  uploadedBy: "c1",
  uploadedAt: "2025-05-01T00:00:00.000Z",
};

function setup(over: Partial<ExtractDeps> = {}) {
  const statuses: DocumentStatus[] = [];
  const cache = new Map<string, CachedExtraction>();
  const saved: unknown[] = [];
  const deps: ExtractDeps = {
    getDocument: async (_c, id) => (id === doc.id ? doc : null),
    setStatus: async (_c, _id, s) => void statuses.push(s),
    read: async () => ({ bytes: new Uint8Array([1, 2, 3]), mimeType: "image/jpeg" }),
    callModel: vi.fn(async () => ({ raw: cebBill as unknown, model: "m" })),
    getCached: async (sha) => cache.get(sha) ?? null,
    putCached: async (sha, v) => void cache.set(sha, v),
    saveExtraction: async (e) => void saved.push(e),
    now: () => "2025-05-02T00:00:00.000Z",
    newId: () => "ext-1",
    ...over,
  };
  return { deps, statuses, cache, saved };
}

describe("extractDocument", () => {
  it("extracting → extracted for a confident result, masks the account and stores it", async () => {
    const { deps, statuses, saved } = setup();
    const r = await extractDocument(deps, "c1", "d1");
    expect(statuses).toEqual(["extracting", "extracted"]);
    expect(r.kind).toBe("extraction");
    if (r.kind !== "extraction") return;
    expect(r.extraction.needsReview).toBe(false);
    expect(r.extraction.cached).toBe(false);
    expect(r.extraction.fields.accountNumber.value).toBe("*******4821");
    expect(saved).toHaveLength(1);
  });

  it("low confidence → needs_review with the flagged fields", async () => {
    const { deps, statuses } = setup({ callModel: async () => ({ raw: lowConfidencePetrol, model: "m" }) });
    const r = await extractDocument(deps, "c1", "d1");
    expect(statuses).toEqual(["extracting", "needs_review"]);
    if (r.kind !== "extraction") throw new Error("unexpected");
    expect(r.extraction.needsReview).toBe(true);
    expect(r.extraction.lowConfidenceFields).toEqual(["supplier", "quantity"]);
  });

  it("schema-invalid output → needs_review, nothing stored or cached", async () => {
    const { deps, statuses, saved, cache } = setup({ callModel: async () => ({ raw: { junk: 1 }, model: "m" }) });
    const r = await extractDocument(deps, "c1", "d1");
    expect(r.kind).toBe("invalid");
    expect(statuses).toEqual(["extracting", "needs_review"]);
    expect(saved).toHaveLength(0);
    expect(cache.size).toBe(0);
  });

  it("model or storage errors → failed, error rethrown", async () => {
    const { deps, statuses } = setup({
      callModel: async () => {
        throw new Error("503");
      },
    });
    await expect(extractDocument(deps, "c1", "d1")).rejects.toThrow("503");
    expect(statuses).toEqual(["extracting", "failed"]);
  });

  it("second upload of the same bytes skips the model call (cache by server-side file hash)", async () => {
    const { deps } = setup();
    await extractDocument(deps, "c1", "d1");
    const second = await extractDocument(deps, "c1", "d1");
    expect(deps.callModel).toHaveBeenCalledTimes(1);
    if (second.kind !== "extraction") throw new Error("unexpected");
    expect(second.extraction.cached).toBe(true);
  });

  it("a different file misses the cache", async () => {
    const { deps } = setup();
    await extractDocument(deps, "c1", "d1");
    const other = setup({ read: async () => ({ bytes: new Uint8Array([9]), mimeType: "image/jpeg" }) });
    await extractDocument(other.deps, "c1", "d1");
    expect(other.deps.callModel).toHaveBeenCalledTimes(1);
  });

  it("re-validates cached fields and falls back to the model when they are corrupt", async () => {
    const { deps, cache } = setup();
    await extractDocument(deps, "c1", "d1");
    for (const k of cache.keys()) cache.set(k, { model: "m", fields: { junk: 1 } as never, lowConfidenceFields: [] });
    const r = await extractDocument(deps, "c1", "d1");
    expect(deps.callModel).toHaveBeenCalledTimes(2);
    if (r.kind !== "extraction") throw new Error("unexpected");
    expect(r.extraction.cached).toBe(false);
  });

  it("unknown document → throws without touching status", async () => {
    const { deps, statuses } = setup();
    await expect(extractDocument(deps, "c1", "nope")).rejects.toThrow(/not found/i);
    expect(statuses).toEqual([]);
  });
});
