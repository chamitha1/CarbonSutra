import { describe, expect, it } from "vitest";
import { CompanySchema } from "@/types/domain";
import { buildCompany, defaultReportingPeriod, validatePeriod, validateSiteName } from "./company-form";

describe("defaultReportingPeriod", () => {
  it("is the last completed Sri Lankan financial year (1 Apr – 31 Mar)", () => {
    expect(defaultReportingPeriod(new Date("2026-12-10"))).toEqual({ start: "2025-04-01", end: "2026-03-31" });
  });

  it("rolls over once a financial year ends", () => {
    expect(defaultReportingPeriod(new Date("2026-03-31"))).toEqual({ start: "2024-04-01", end: "2025-03-31" });
    expect(defaultReportingPeriod(new Date("2026-04-01"))).toEqual({ start: "2025-04-01", end: "2026-03-31" });
  });
});

describe("validatePeriod", () => {
  it("accepts a 12-month period", () => {
    expect(validatePeriod({ start: "2025-04-01", end: "2026-03-31" })).toBeNull();
    expect(validatePeriod({ start: "2025-01-01", end: "2025-12-31" })).toBeNull();
  });

  it("rejects an end date before the start", () => {
    expect(validatePeriod({ start: "2026-03-31", end: "2025-04-01" })).toMatch(/after/i);
  });

  it("rejects a period that is not 12 months", () => {
    expect(validatePeriod({ start: "2025-04-01", end: "2025-12-31" })).toMatch(/12 months/i);
  });

  it("rejects missing dates", () => {
    expect(validatePeriod({ start: "", end: "2026-03-31" })).not.toBeNull();
  });
});

describe("validateSiteName", () => {
  it("rejects blank names", () => {
    expect(validateSiteName("   ", [])).toMatch(/required/i);
  });

  it("rejects duplicates, ignoring case and spaces", () => {
    expect(validateSiteName(" colombo hq ", ["Colombo HQ"])).toMatch(/already/i);
  });

  it("accepts a new name", () => {
    expect(validateSiteName("Galle Store", ["Colombo HQ"])).toBeNull();
  });
});

describe("buildCompany", () => {
  it("uses the uid as both company id and owner, and trims the name", () => {
    const company = buildCompany(
      "uid-1",
      { name: "  Acme (Pvt) Ltd ", reportingPeriod: { start: "2025-04-01", end: "2026-03-31" } },
      new Date("2026-12-10T00:00:00.000Z"),
    );
    expect(company).toEqual({
      id: "uid-1",
      ownerUid: "uid-1",
      name: "Acme (Pvt) Ltd",
      reportingPeriod: { start: "2025-04-01", end: "2026-03-31" },
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    expect(CompanySchema.safeParse(company).success).toBe(true);
  });
});
