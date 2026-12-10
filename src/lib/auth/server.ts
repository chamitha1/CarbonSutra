import "server-only";
/**
 * Verifies the Firebase ID token on API requests. Wrap every route in handle(), which also
 * keeps GET routes dynamic under Next.js Cache Components (otherwise they prerender at build).
 *
 * AUTH_DISABLED=true (local fixture development only, never set in apphosting.yaml)
 * returns a fixed demo user so the UI can be built before sign-in works.
 */
import { connection } from "next/server";
import { DEMO_UID } from "@/lib/fixtures";

export type AuthedUser = { uid: string; email: string | null };

export class AuthError extends Error {}

export async function requireUser(request: Request): Promise<AuthedUser> {
  const header = request.headers.get("authorization");
  if (process.env.AUTH_DISABLED === "true") {
    return { uid: DEMO_UID, email: "demo@carbonsutra.local" };
  }
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new AuthError("Missing bearer token");
  const { adminAuth } = await import("@/lib/db/admin");
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email ?? null };
  } catch {
    throw new AuthError("Invalid token");
  }
}

/** Wraps a route handler: maps AuthError → 401, ZodError → 400, anything else → 500. */
export function handle<C>(fn: (request: Request, ctx: C) => Promise<Response>) {
  return async (request: Request, ctx: C): Promise<Response> => {
    // Opt out of prerendering before the try: Next signals prerender interruption by
    // throwing, and that internal error must not be caught and turned into a 500.
    await connection();
    try {
      return await fn(request, ctx);
    } catch (err) {
      if (err instanceof AuthError) return Response.json({ error: err.message }, { status: 401 });
      if (err instanceof Error && err.name === "ZodError") {
        // Paths only, never values: the response body is invisible on the dashboard and documents hold company data.
        console.warn("Invalid request or stored data at", request.url, (err as { issues?: { path: unknown[] }[] }).issues?.map((i) => i.path.join(".")));
        return Response.json(
          { error: "Invalid request", details: (err as { issues?: unknown }).issues },
          { status: 400 },
        );
      }
      console.error(err);
      return Response.json({ error: "Internal error" }, { status: 500 });
    }
  };
}

/** Local UI development only: serve fixtures when auth is off and no Firebase credentials are set. */
export const useFixtures = () =>
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_DISABLED === "true" &&
  !process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
