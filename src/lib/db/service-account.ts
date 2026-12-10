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

const stripBom = (s: string) => s.replace(/^﻿/, "").trim();

/** Removes one layer of matching quotes, as pasted from a .env line or a JSON string. */
function unquote(s: string): string {
  const q = s[0];
  if (s.length < 2 || (q !== '"' && q !== "'") || s[s.length - 1] !== q) return s;
  const inner = s.slice(1, -1);
  if (q === '"') {
    try {
      const decoded: unknown = JSON.parse(s); // handles \" escapes of a quoted raw JSON value
      if (typeof decoded === "string") return decoded;
    } catch {
      /* fall through to the plain inner text */
    }
  }
  return inner;
}

function decodeBase64(s: string): string {
  const buf = Buffer.from(s.replace(/\s+/g, ""), "base64"); // also accepts the url-safe alphabet
  const utf16 = (buf[0] === 0xff && buf[1] === 0xfe) || (buf.length > 1 && buf[1] === 0); // PowerShell Out-File
  return buf.toString(utf16 ? "utf16le" : "utf8");
}

function parseJson(text: string): unknown {
  const candidates = [text, decodeBase64(text)];
  for (const candidate of candidates) {
    try {
      let value: unknown = JSON.parse(stripBom(candidate));
      if (typeof value === "string") value = JSON.parse(stripBom(value)); // double-encoded
      return value;
    } catch {
      /* try the next interpretation */
    }
  }
  throw new Error(
    `FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON (raw or base64). ` +
      `Value has length ${text.length}; expected raw JSON starting with "{" or base64 starting with "eyJ" ` +
      `(a base64 key file is usually 3000+ characters).`,
  );
}

export function parseServiceAccountKey(raw: string | undefined): ServiceAccountKey | undefined {
  const text = raw ? unquote(stripBom(raw)) : "";
  if (!text) return undefined;

  const parsed = parseJson(text);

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
