import { describe, expect, it } from "vitest";
import { acceptExtraction, maskAccountNumber } from "./accept";
import { cebBill, lowConfidencePetrol, nullAccount } from "./__fixtures__/g1-responses";

describe("maskAccountNumber", () => {
  it("keeps only the last 4 digits", () => {
    expect(maskAccountNumber("0123 4567 4821")).toBe("**********4821");
    expect(maskAccountNumber("A/12-9981")).toBe("*****9981");
  });
  it("masks everything when 4 or fewer characters", () => {
    expect(maskAccountNumber("12")).toBe("**");
  });
});

describe("acceptExtraction", () => {
  it("returns ok for a confident, valid response and masks the account number", () => {
    const r = acceptExtraction(cebBill);
    expect(r.status).toBe("ok");
    if (r.status === "invalid") throw new Error("unexpected");
    expect(r.fields.accountNumber.value).toBe("*******4821");
    expect(r.lowConfidenceFields).toEqual([]);
    expect(JSON.stringify(r.fields)).not.toContain("0123456");
  });

  it("returns needs-review listing every field under the 0.8 threshold", () => {
    const r = acceptExtraction(lowConfidencePetrol);
    expect(r.status).toBe("needs-review");
    if (r.status !== "needs-review") throw new Error("unexpected");
    expect(r.lowConfidenceFields).toEqual(["supplier", "quantity"]);
  });

  it("treats a confidence exactly at the threshold as acceptable", () => {
    const r = acceptExtraction({ ...cebBill, supplier: { value: "CEB", confidence: 0.8 } });
    expect(r.status).toBe("ok");
  });

  it("needs review when a required field is null even if confidence is high", () => {
    const r = acceptExtraction({ ...cebBill, quantity: { value: null, confidence: 0.99 } });
    expect(r.status).toBe("needs-review");
    if (r.status !== "needs-review") throw new Error("unexpected");
    expect(r.lowConfidenceFields).toContain("quantity");
  });

  it("allows a null account number (not every document has one)", () => {
    expect(acceptExtraction(nullAccount).status).toBe("ok");
  });

  it("needs review when periodEnd is before periodStart", () => {
    const r = acceptExtraction({
      ...cebBill,
      periodStart: { value: "2025-05-01", confidence: 0.95 },
      periodEnd: { value: "2025-04-01", confidence: 0.95 },
    });
    expect(r.status).toBe("needs-review");
  });

  it("is invalid when the response fails the Zod schema", () => {
    expect(acceptExtraction({ ...cebBill, unit: { value: "gallons", confidence: 0.9 } }).status).toBe("invalid");
    expect(acceptExtraction({ nonsense: true }).status).toBe("invalid");
    expect(acceptExtraction(null).status).toBe("invalid");
  });

  it("never returns the raw account number for invalid input", () => {
    const r = acceptExtraction({ ...cebBill, unit: { value: "x", confidence: 1 } });
    expect(JSON.stringify(r)).not.toContain("0123456");
  });
});
