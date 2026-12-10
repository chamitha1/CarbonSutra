/**
 * Rerunnable seed of the cited emission factors into Firestore (emissionFactors/{ID@version}).
 *   npm run seed:factors
 * Credentials match src/lib/db/admin.ts: FIREBASE_SERVICE_ACCOUNT_KEY (raw or base64 JSON) from
 * .env.local, else application default credentials (`gcloud auth application-default login`).
 * Needs NEXT_PUBLIC_FIREBASE_PROJECT_ID unless the key carries a project_id. Run it from your
 * machine; Vercel never runs it. FIRESTORE_EMULATOR_HOST targets the emulator.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { COLLECTIONS } from "../src/lib/db/collections";
import { parseServiceAccountKey } from "../src/lib/db/service-account";
import { seedFactors } from "../src/lib/engine/factors";

const serviceAccount = parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
const projectId = serviceAccount?.projectId ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error("Set NEXT_PUBLIC_FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_KEY");

const app =
  getApps()[0] ?? initializeApp({ projectId, ...(serviceAccount ? { credential: cert(serviceAccount) } : {}) });
const col = getFirestore(app).collection(COLLECTIONS.emissionFactors);

// Wrapped in a function: tsx compiles this file as CommonJS, which has no top-level await.
async function main() {
  const n = await seedFactors({ set: (id, data) => col.doc(id).set(data) });
  console.log(`Seeded ${n} emission factors into ${projectId}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
