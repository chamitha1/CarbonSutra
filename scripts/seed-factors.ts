/**
 * Rerunnable seed of the cited emission factors into Firestore (emissionFactors/{ID@version}).
 *   npm run seed:factors
 * Needs `gcloud auth application-default login` (or GOOGLE_APPLICATION_CREDENTIALS) and
 * NEXT_PUBLIC_FIREBASE_PROJECT_ID. Use FIRESTORE_EMULATOR_HOST to target the emulator.
 */
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { COLLECTIONS } from "../src/lib/db/collections";
import { seedFactors } from "../src/lib/engine/factors";

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error("Set NEXT_PUBLIC_FIREBASE_PROJECT_ID");

const db = getFirestore(getApps()[0] ?? initializeApp({ projectId }));
const col = db.collection(COLLECTIONS.emissionFactors);

const n = await seedFactors({ set: (id, data) => col.doc(id).set(data) });
console.log(`Seeded ${n} emission factors into ${projectId}.`);
