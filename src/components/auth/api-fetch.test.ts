import { describe, expect, it, vi } from "vitest";
import { ApiRequestError, createApiFetch } from "./api-fetch";

const okJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function setup(authHeader: Record<string, string>, response: Response = okJson({ ok: true })) {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response);
  const apiFetch = createApiFetch(async () => authHeader, fetchImpl);
  const sentHeaders = () => new Headers(fetchImpl.mock.calls[0][1]?.headers);
  return { apiFetch, fetchImpl, sentHeaders };
}

describe("apiFetch", () => {
  it("sends the Firebase ID token as a bearer token when signed in", async () => {
    const { apiFetch, sentHeaders } = setup({ Authorization: "Bearer id-token-123" });
    await apiFetch("/api/ledger");
    expect(sentHeaders().get("Authorization")).toBe("Bearer id-token-123");
  });

  it("sends no Authorization header when signed out", async () => {
    const { apiFetch, sentHeaders } = setup({});
    await apiFetch("/api/ledger");
    expect(sentHeaders().has("Authorization")).toBe(false);
  });

  it("keeps the caller's headers and sets JSON content type for string bodies", async () => {
    const { apiFetch, fetchImpl, sentHeaders } = setup({ Authorization: "Bearer t" });
    await apiFetch("/api/extract", {
      method: "POST",
      body: JSON.stringify({ sourceDocumentId: "doc-1" }),
      headers: { "X-Trace": "abc" },
    });
    expect(fetchImpl.mock.calls[0][0]).toBe("/api/extract");
    expect(sentHeaders().get("X-Trace")).toBe("abc");
    expect(sentHeaders().get("Content-Type")).toBe("application/json");
  });

  it("returns the parsed JSON body", async () => {
    const { apiFetch } = setup({}, okJson({ rows: [1, 2] }));
    await expect(apiFetch<{ rows: number[] }>("/api/ledger")).resolves.toEqual({ rows: [1, 2] });
  });

  it("throws ApiRequestError with the status and server message on a non-2xx response", async () => {
    const { apiFetch } = setup({}, okJson({ error: "Missing bearer token" }, 401));
    const error = await apiFetch("/api/ledger").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({ status: 401, message: "Missing bearer token" });
  });
});
