/**
 * Parses FIREBASE_SERVICE_ACCOUNT_KEY: the service-account JSON, either raw or base64-encoded
 * (base64 survives dashboards that mangle quotes and newlines). Server only; never prefix the
 * variable with NEXT_PUBLIC_. Errors never echo the value.
 */
export type ServiceAccountKey = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
};

export function parseServiceAccountKey(raw: string | undefined): ServiceAccountKey | undefined {
  const text = raw?.trim();
  if (!text) return undefined;

  const json = text.startsWith("{") ? text : Buffer.from(text, "base64").toString("utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON (raw or base64).");
  }

  const { project_id, client_email, private_key } = (parsed ?? {}) as Record<string, unknown>;
  if (typeof project_id !== "string" || typeof client_email !== "string" || typeof private_key !== "string") {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY must contain project_id, client_email and private_key.");
  }

  return {
    projectId: project_id,
    clientEmail: client_email,
    // Env stores often turn real newlines into the two characters "\n".
    privateKey: private_key.replace(/\\n/g, "\n"),
  };
}
