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

  describe("values as they get mangled when pasted into a dashboard", () => {
    const json = JSON.stringify(key);
    const b64 = Buffer.from(json).toString("base64");

    it.each([
      ["raw JSON wrapped in double quotes", `"${json.replace(/"/g, '\\"')}"`],
      ["raw JSON wrapped in single quotes", `'${json}'`],
      ["base64 wrapped in quotes", `"${b64}"`],
      ["base64 with line breaks", b64.replace(/(.{20})/g, "$1\n")],
      ["base64url", b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")],
      ["raw JSON with a BOM", `﻿${json}`],
      ["base64 of a UTF-16 file (PowerShell Out-File)", Buffer.from(`﻿${json}`, "utf16le").toString("base64")],
      ["base64 of a file with a UTF-8 BOM", Buffer.from(`﻿${json}`, "utf8").toString("base64")],
    ])("accepts %s", (_name, value) => {
      expect(parseServiceAccountKey(value)?.projectId).toBe("demo");
    });
  });

  it("reports the shape of a bad value, never the value", () => {
    const secret = "AKIA-super-secret-value";
    try {
      parseServiceAccountKey(`not-json-${secret}`);
      expect.unreachable();
    } catch (e) {
      const msg = String(e);
      expect(msg).toMatch(/length \d+/);
      expect(msg).not.toContain(secret);
    }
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
