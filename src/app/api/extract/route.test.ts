import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const extractDocument = vi.fn();
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/ai/extract", () => ({ extractDocument: (...a: unknown[]) => extractDocument(...a) }));
vi.mock("@/lib/ai/deps", () => ({ productionExtractDeps: () => ({}) }));

import { fixtureExtractions } from "@/lib/fixtures";
import { POST } from "./route";

const call = (sourceDocumentId: string) =>
  POST(
    new Request("http://test/api/extract", { method: "POST", body: JSON.stringify({ sourceDocumentId }) }),
    undefined as never,
  );

describe("POST /api/extract fixture gate", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AUTH_DISABLED", "true");
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_KEY", "");
    extractDocument.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("serves the fixture for local UI work: auth off and no Firebase service account", async () => {
    const res = await call(fixtureExtractions[0].sourceDocumentId);
    expect(res.status).toBe(200);
    expect((await res.json()).extraction.id).toBe(fixtureExtractions[0].id);
    expect(extractDocument).not.toHaveBeenCalled();
  });

  it("runs real extraction once a Firebase service account is configured, even with no Gemini key", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_KEY", "{}");
    vi.stubEnv("GEMINI_API_KEY", "");
    extractDocument.mockResolvedValue({ kind: "invalid", error: "bad" });
    const res = await call("doc-1");
    expect(extractDocument).toHaveBeenCalledOnce();
    expect(res.status).toBe(422);
  });

  it("never serves the fixture in production, even with AUTH_DISABLED leaked", async () => {
    vi.stubEnv("NODE_ENV", "production");
    extractDocument.mockResolvedValue({ kind: "invalid", error: "bad" });
    await call("doc-1").catch(() => {});
    expect(extractDocument).toHaveBeenCalledOnce();
  });
});
