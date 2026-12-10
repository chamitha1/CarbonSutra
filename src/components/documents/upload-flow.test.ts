import { describe, expect, it, vi } from "vitest";
import { runUpload, type UploadDeps } from "./upload-flow";

const pdf = () => new File([new Uint8Array([1, 2, 3])], "CEB bill.pdf", { type: "application/pdf" });
const input = (file: File | null = pdf()) => ({ file, siteId: "s1", companyId: "c1", uid: "c1" });

function deps(overrides: Partial<UploadDeps> = {}) {
  const calls: string[] = [];
  const d: UploadDeps = {
    newDocumentId: () => "d1",
    putFile: vi.fn(async (path: string) => void calls.push(`put:${path}`)),
    saveDocument: vi.fn(async (doc) => void calls.push(`save:${doc.status}`)),
    requestExtraction: vi.fn(async (id: string) => void calls.push(`extract:${id}`)),
    now: () => new Date("2026-12-10T00:00:00Z"),
    ...overrides,
  };
  return { d, calls };
}

describe("runUpload", () => {
  it("stores the file, then the record, then requests extraction", async () => {
    const { d, calls } = deps();
    const result = await runUpload(d, input());
    expect(calls).toEqual(["put:companies/c1/documents/d1/CEB-bill.pdf", "save:uploaded", "extract:d1"]);
    expect(result).toMatchObject({
      ok: true,
      document: { fileName: "CEB-bill.pdf", sha256: expect.any(String) },
    });
  });

  it("does nothing when validation fails", async () => {
    const { d, calls } = deps();
    expect(await runUpload(d, input(null))).toEqual({ ok: false, error: "Choose a file to upload." });
    expect(calls).toEqual([]);
  });

  it("does not create a record when the file upload fails", async () => {
    const { d, calls } = deps({ putFile: async () => Promise.reject(new Error("Storage full")) });
    expect(await runUpload(d, input())).toEqual({ ok: false, error: "Upload failed: Storage full" });
    expect(calls).toEqual([]);
  });

  it("keeps the document when only the extract call fails", async () => {
    const { d } = deps({ requestExtraction: async () => Promise.reject(new Error("500")) });
    expect(await runUpload(d, input())).toMatchObject({ ok: true, extractionError: "500" });
  });
});
