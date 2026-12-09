// Deploy check: proves the server runs and shows which config is present (never the values).
import { connection } from "next/server";

export async function GET() {
  await connection();
  return Response.json({
    ok: true,
    geminiModel: process.env.GEMINI_MODEL ?? null,
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    firebaseProjectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? null,
    authDisabled: process.env.AUTH_DISABLED === "true",
  });
}
