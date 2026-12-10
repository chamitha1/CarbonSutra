import { describe, expect, it } from "vitest";
import { MAX_DOCUMENT_BYTES, checkUpload, documentKey, isOwnDocumentPath } from "./index";

describe("checkUpload", () => {
  it("accepts JPEG, PNG and PDF within the cap", () => {
    for (const t of ["image/jpeg", "image/png", "application/pdf"]) {
      expect(checkUpload(t, MAX_DOCUMENT_BYTES)).toEqual({ ok: true });
    }
  });

  it("rejects other types and oversize files", () => {
    expect(checkUpload("image/gif", 10)).toEqual({ ok: false, reason: "type_not_allowed" });
    expect(checkUpload("image/png", MAX_DOCUMENT_BYTES + 1)).toEqual({ ok: false, reason: "too_large" });
  });
});

describe("documentKey", () => {
  it("is scoped by company and document", () => {
    expect(documentKey("c1", "d1", "bill.pdf")).toBe("companies/c1/documents/d1/bill.pdf");
  });
});

describe("isOwnDocumentPath", () => {
  it("accepts a key under the user's own company", () => {
    expect(isOwnDocumentPath("u1", documentKey("u1", "d1", "bill.pdf"))).toBe(true);
  });
  it("rejects other companies, traversal and nested paths", () => {
    expect(isOwnDocumentPath("u1", documentKey("u2", "d1", "bill.pdf"))).toBe(false);
    expect(isOwnDocumentPath("u1", "companies/u1/documents/../x/bill.pdf")).toBe(false);
    expect(isOwnDocumentPath("u1", "companies/u1/documents/d1/a/bill.pdf")).toBe(false);
    expect(isOwnDocumentPath("", "companies//documents/d1/bill.pdf")).toBe(false);
  });
});
