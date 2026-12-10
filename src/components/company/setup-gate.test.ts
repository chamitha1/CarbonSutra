import { describe, expect, it } from "vitest";
import { setupRedirect } from "./setup-gate";

describe("setupRedirect", () => {
  it("sends a user without a company to /setup from any page", () => {
    expect(setupRedirect("/", false)).toBe("/setup");
    expect(setupRedirect("/settings", false)).toBe("/setup");
  });

  it("leaves a user without a company on /setup", () => {
    expect(setupRedirect("/setup", false)).toBeNull();
  });

  it("lets a returning user skip setup", () => {
    expect(setupRedirect("/setup", true)).toBe("/");
    expect(setupRedirect("/ledger", true)).toBeNull();
  });
});
