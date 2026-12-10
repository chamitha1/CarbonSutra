import { describe, expect, it, vi } from "vitest";
import { cebBill } from "@/lib/ai/__fixtures__/g1-responses";
import type { CachedExtraction } from "@/lib/ai/extract";
import { fileHash, warmExtractionCache, type WarmDeps } from "./warm-cache";

const bytes = new TextEncoder().encode("abc");
const file = { name: "ceb-april.png", bytes, mimeType: "image/png" };

function deps(over: Partial<WarmDeps> = {}) {
  const store = new Map<string, CachedExtraction>();
  const d: WarmDeps = {
    getCached: async (h) => store.get(h) ?? null,
    putCached: vi.fn(async (h, v) => void store.set(h, v)),
    callModel: vi.fn(async () => ({ raw: cebBill, model: "test-model" })),
    ...over,
  };
  return { d, store };
}

describe("fileHash", () => {
  it("is the standard SHA-256 hex digest, the key /api/extract hashes with", () => {
    expect(fileHash(bytes)).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("warmExtractionCache", () => {
  it("stores an accepted, masked result under the file hash", async () => {
    const { d, store } = deps();
    const [o] = await warmExtractionCache(d, [file]);
    expect(o.result).toBe("cached");
    const stored = store.get(fileHash(bytes));
    expect(stored?.model).toBe("test-model");
    expect(stored?.fields.accountNumber.value).not.toBe(cebBill.accountNumber.value); // masked
  });

  it("skips a file that is already cached and does not call the model", async () => {
    const { d } = deps();
    await warmExtractionCache(d, [file]);
    const second = await warmExtractionCache(d, [file]);
    expect(second[0].result).toBe("already-cached");
    expect(d.callModel).toHaveBeenCalledOnce();
  });

  it("never caches an unparseable reply", async () => {
    const { d, store } = deps({ callModel: async () => ({ raw: { nonsense: true }, model: "m" }) });
    const [o] = await warmExtractionCache(d, [file]);
    expect(o.result).toBe("invalid");
    expect(store.size).toBe(0);
  });

  it("continues past a bad file to warm the rest", async () => {
    const other = { name: "b.png", bytes: new TextEncoder().encode("xyz"), mimeType: "image/png" };
    const replies = [{ nonsense: true }, cebBill];
    const { d } = deps({ callModel: async () => ({ raw: replies.shift(), model: "m" }) });
    const out = await warmExtractionCache(d, [file, other]);
    expect(out.map((o) => o.result)).toEqual(["invalid", "cached"]);
  });
});
