/**
 * Pre-extracts the demo documents into the global extractionCache (ticket A11), so uploading
 * them on the deployed app is served from the cache instantly and does not depend on Gemini
 * quota or latency during the recording.
 *   npm run warm:cache                 reads eval/docs (git-ignored synthetic samples)
 *   npm run warm:cache -- <folder>     reads another folder, kept outside the repo
 * Needs GEMINI_API_KEY and the Firebase credentials from .env.local, for the same project the
 * deployed app uses. Caches masked fields only. Upload the very same files: the key is their hash.
 * Run via the npm script: it enables the react-server condition so `server-only` imports load.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { callGeminiG1 } from "../src/lib/ai/gemini-g1";
import type { CachedExtraction } from "../src/lib/ai/extract";
import { COLLECTIONS } from "../src/lib/db/collections";
import { parseServiceAccountKey } from "../src/lib/db/service-account";
import { warmExtractionCache, type WarmFile } from "../src/lib/demo/warm-cache";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".pdf": "application/pdf",
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Retries transient model errors (503, 429) with a growing pause, as the eval script does. */
async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts) throw e;
      await sleep(2000 * i);
    }
  }
}

const serviceAccount = parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
const projectId = serviceAccount?.projectId ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error("Set NEXT_PUBLIC_FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_KEY");
const app =
  getApps()[0] ?? initializeApp({ projectId, ...(serviceAccount ? { credential: cert(serviceAccount) } : {}) });
const cache = getFirestore(app).collection(COLLECTIONS.extractionCache);

async function main() {
  const dir = path.resolve(process.argv[2] ?? path.join(__dirname, "..", "eval", "docs"));
  const names = (await readdir(dir)).filter((n) => MIME[path.extname(n).toLowerCase()]).sort();
  if (names.length === 0) throw new Error(`No .jpg, .png or .pdf files in ${dir}`);
  const files: WarmFile[] = await Promise.all(
    names.map(async (name) => ({
      name,
      bytes: new Uint8Array(await readFile(path.join(dir, name))),
      mimeType: MIME[path.extname(name).toLowerCase()],
    })),
  );

  const outcomes = await warmExtractionCache(
    {
      async getCached(sha) {
        const snap = await cache.doc(sha).get();
        return snap.exists ? (snap.data() as CachedExtraction) : null;
      },
      putCached: (sha, value) => cache.doc(sha).set(value).then(() => undefined),
      callModel: (input) => withRetry(() => callGeminiG1(input)),
    },
    files,
  );
  for (const o of outcomes) console.log(`${o.result.padEnd(14)} ${o.sha256.slice(0, 12)}  ${o.name}${"error" in o ? `  (${o.error})` : ""}`);
  const bad = outcomes.filter((o) => o.result === "invalid").length;
  console.log(`${outcomes.length - bad} of ${outcomes.length} files are in the cache of ${projectId}.`);
  if (bad) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
