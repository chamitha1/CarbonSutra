import { describe, expect, it } from "vitest";
import { MAX_DOCUMENT_BYTES } from "@/lib/storage";
import type { SourceDocument } from "@/types/domain";
import { DocumentStatusSchema } from "@/types/domain";
import {
  STATUS_DISPLAY,
  buildSourceDocument,
  documentFilePath,
  formatDateTime,
  safeFileName,
  sha256Hex,
  sortDocuments,
  toDocumentRows,
  validateUpload,
} from "./documents";

const file = (type: string, size: number) => ({ name: "bill.pdf", type, size });

describe("validateUpload", () => {
  it("accepts an allowed file with a site", () => {
    expect(validateUpload(file("application/pdf", 1000), "s1")).toBeNull();
  });
  it("requires a file and a site", () => {
    expect(validateUpload(null, "s1")).toMatch(/choose a file/i);
    expect(validateUpload(file("image/png", 10), "")).toMatch(/site/i);
  });
  it("rejects wrong types and oversize files", () => {
    expect(validateUpload(file("image/gif", 10), "s1")).toMatch(/JPEG, PNG or PDF/);
    expect(validateUpload(file("image/png", MAX_DOCUMENT_BYTES + 1), "s1")).toMatch(/5 MB/);
  });
});

describe("safeFileName", () => {
  it("keeps the extension and strips path-unsafe characters", () => {
    expect(safeFileName("CEB bill / Jan#1.PDF")).toBe("CEB-bill-Jan-1.PDF");
    expect(safeFileName("   ")).toBe("document");
  });
});

describe("sha256Hex", () => {
  it("hashes bytes to lowercase hex", async () => {
    const hex = await sha256Hex(new TextEncoder().encode("abc"));
    expect(hex).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("STATUS_DISPLAY", () => {
  it("has a label for every status", () => {
    for (const s of DocumentStatusSchema.options) expect(STATUS_DISPLAY[s].label).toBeTruthy();
  });
});

describe("buildSourceDocument", () => {
  it("creates an uploaded record under the company key", () => {
    const doc = buildSourceDocument({
      id: "d1",
      companyId: "c1",
      siteId: "s1",
      uid: "u1",
      fileName: "bill.pdf",
      mimeType: "application/pdf",
      sha256: "h",
      now: new Date("2026-12-10T00:00:00Z"),
    });
    expect(doc).toEqual({
      id: "d1",
      companyId: "c1",
      siteId: "s1",
      storagePath: "companies/c1/documents/d1/bill.pdf",
      fileName: "bill.pdf",
      mimeType: "application/pdf",
      sha256: "h",
      status: "uploaded",
      uploadedBy: "u1",
      uploadedAt: "2026-12-10T00:00:00.000Z",
    });
  });
});

describe("sortDocuments", () => {
  it("puts the newest first", () => {
    const d = (id: string, uploadedAt: string) => ({ id, uploadedAt }) as SourceDocument;
    const sorted = sortDocuments([d("a", "2026-01-01T00:00:00Z"), d("b", "2026-02-01T00:00:00Z")]);
    expect(sorted.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

describe("toDocumentRows", () => {
  it("joins site names, newest first, with a fallback for missing sites", () => {
    const d = (id: string, siteId: string, uploadedAt: string) =>
      ({ id, siteId, uploadedAt }) as SourceDocument;
    const rows = toDocumentRows(
      [d("a", "s1", "2026-01-01T00:00:00Z"), d("b", "gone", "2026-02-01T00:00:00Z")],
      [{ id: "s1", name: "Colombo HQ" }],
    );
    expect(rows.map((r) => [r.id, r.siteName])).toEqual([
      ["b", "Unknown site"],
      ["a", "Colombo HQ"],
    ]);
  });
});

describe("formatDateTime", () => {
  it("shows Sri Lanka time (UTC+05:30)", () => {
    expect(formatDateTime("2026-12-10T00:00:00Z")).toBe("10 Dec 2026, 05:30");
  });
});

describe("documentFilePath", () => {
  it("is the owner-only file route for a document, with the id URL-encoded", () => {
    expect(documentFilePath("doc-ceb-apr")).toBe("/api/documents/doc-ceb-apr/file");
    expect(documentFilePath("a/b c")).toBe("/api/documents/a%2Fb%20c/file");
  });
});
