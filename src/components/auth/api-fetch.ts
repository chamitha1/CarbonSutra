/**
 * fetch wrapper for our /api routes: attaches the auth header, parses JSON, and turns
 * non-2xx responses into ApiRequestError. Kept free of Firebase so it can be unit-tested;
 * the app uses the bound `apiFetch` from ./api.
 */
import type { ApiError } from "@/types/api";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
  }
}

export type GetAuthHeader = () => Promise<Record<string, string>>;

export function createApiFetch(
  getAuthHeader: GetAuthHeader,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
) {
  return async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    for (const [name, value] of Object.entries(await getAuthHeader())) headers.set(name, value);
    if (typeof init.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetchImpl(path, { ...init, headers });
    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const error = body as Partial<ApiError> | null;
      throw new ApiRequestError(response.status, error?.error ?? response.statusText, error?.details);
    }
    return body as T;
  };
}
