import { describe, expect, it } from "vitest";
import { parseServiceAccountKey } from "./service-account";

const key = {
  project_id: "demo",
  client_email: "svc@demo.iam.gserviceaccount.com",
  private_key: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n",
};

describe("parseServiceAccountKey", () => {
  it("returns undefined when unset or blank", () => {
    expect(parseServiceAccountKey(undefined)).toBeUndefined();
    expect(parseServiceAccountKey("  ")).toBeUndefined();
  });

  it("parses raw JSON and restores newlines in the private key", () => {
    const parsed = parseServiceAccountKey(JSON.stringify(key));
    expect(parsed?.projectId).toBe("demo");
    expect(parsed?.clientEmail).toBe(key.client_email);
    expect(parsed?.privateKey).toBe("-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n");
  });

  it("parses base64-encoded JSON", () => {
    const b64 = Buffer.from(JSON.stringify(key)).toString("base64");
    expect(parseServiceAccountKey(b64)?.projectId).toBe("demo");
  });

  it("rejects invalid input without echoing it", () => {
    expect(() => parseServiceAccountKey("{not json")).toThrow(/not valid JSON/);
    expect(() => parseServiceAccountKey('{"project_id":"x"}')).toThrow(/must contain/);
    try {
      parseServiceAccountKey("{secret-value");
    } catch (e) {
      expect(String(e)).not.toContain("secret-value");
    }
  });
});
