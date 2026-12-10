"use client";
/**
 * Use this for every call to our /api routes, e.g.
 *   const ledger = await apiFetch<LedgerResponse>(`/api/ledger?period=${period}`);
 * It sends the signed-in user's Firebase ID token as `Authorization: Bearer <token>`.
 */
import { authHeader } from "@/lib/db/client";
import { createApiFetch } from "./api-fetch";

export { ApiRequestError } from "./api-fetch";
export const apiFetch = createApiFetch(authHeader);
