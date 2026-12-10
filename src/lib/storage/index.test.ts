import { describe, expect, it } from "vitest";
import { MAX_DOCUMENT_BYTES, checkUpload, documentKey } from "./index";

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
