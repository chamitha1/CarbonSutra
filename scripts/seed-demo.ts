/**
 * Rerunnable seed of the demo company (ticket A11): company, three sites, 42 confirmed activities
 * and their audit events, all with deterministic ids, so a second run overwrites rather than
 * duplicates.
 *   npm run seed:demo -- --uid <firebase uid of the demo Google account>
 * The uid is in Firebase console > Authentication after that account has signed in once. Run
 * `npm run seed:factors` first: the ledger refuses a row whose factor version is not in Firestore.
 * Credentials as for seed-factors.ts. It refuses to touch a company that exists under another name
 * unless you pass --force, so it cannot overwrite a real user's setup by accident.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { COLLECTIONS, paths } from "../src/lib/db/collections";
import { parseServiceAccountKey } from "../src/lib/db/service-account";
import { DEMO_COMPANY_NAME, buildDemoData } from "../src/lib/demo/demo-data";
import { factorDocId } from "../src/types/domain";

const args = process.argv.slice(2);
const uidAt = args.indexOf("--uid");
const uid = uidAt >= 0 ? args[uidAt + 1] : undefined;
const force = args.includes("--force");
if (!uid || uid.startsWith("--")) throw new Error("Usage: npm run seed:demo -- --uid <firebase uid> [--force]");

const serviceAccount = parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
const projectId = serviceAccount?.projectId ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error("Set NEXT_PUBLIC_FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_KEY");
const app =
  getApps()[0] ?? initializeApp({ projectId, ...(serviceAccount ? { credential: cert(serviceAccount) } : {}) });
const db = getFirestore(app);

async function main(companyUid: string) {
  const existing = await db.doc(paths.company(companyUid)).get();
  const existingName = existing.data()?.name;
  if (existing.exists && existingName !== DEMO_COMPANY_NAME && !force) {
    throw new Error(`Company ${companyUid} already exists as "${existingName}". Pass --force to overwrite it.`);
  }

  const demo = buildDemoData(companyUid, new Date().toISOString());

  const missing: string[] = [];
  for (const key of new Set(demo.activities.map((a) => factorDocId({ id: a.factorId, version: a.factorVersion })))) {
    if (!(await db.collection(COLLECTIONS.emissionFactors).doc(key).get()).exists) missing.push(key);
  }
  if (missing.length) throw new Error(`Factors not seeded in ${projectId}: ${missing.join(", ")}. Run npm run seed:factors.`);

  const batch = db.batch();
  batch.set(db.doc(paths.company(companyUid)), demo.company);
  for (const s of demo.sites) batch.set(db.doc(`${paths.sites(companyUid)}/${s.id}`), s);
  for (const a of demo.activities) batch.set(db.doc(`${paths.activities(companyUid)}/${a.id}`), a);
  for (const e of demo.auditEvents) batch.set(db.doc(`${paths.auditEvents(companyUid)}/${e.id}`), e);
  await batch.commit();

  const total = demo.activities.reduce((sum, a) => sum + a.tCO2e, 0);
  console.log(
    `Seeded ${demo.activities.length} activities, ${demo.sites.length} sites for ${companyUid} in ${projectId}: ` +
      `${total.toFixed(3)} tCO2e over ${demo.company.reportingPeriod.start} to ${demo.company.reportingPeriod.end}.`,
  );
}

main(uid).catch((err) => {
  console.error(err);
  process.exit(1);
});
