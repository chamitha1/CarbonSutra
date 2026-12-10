/**
 * Demo company for the video and live demo (ticket A11): one financial year of confirmed activities
 * across three sites and all five factor categories. Pure builder; scripts/seed-demo.ts writes it.
 *
 * Every tCO2e comes from the engine at the seeded factor version (ADR 0001): nothing is typed in
 * by hand. The activities are manual entries without a document, because real bills never enter the
 * repo (PDPA). The documents to upload live in a private folder; see docs/demo-video-script.md.
 */
import { computeEmissions } from "@/lib/engine/compute";
import { SEED_FACTORS } from "@/lib/engine/factors";
import {
  CATEGORY_SCOPE,
  type Activity,
  type AuditEvent,
  type Company,
  type FactorId,
  type Period,
  type Site,
  type Unit,
} from "@/types/domain";

export const DEMO_COMPANY_NAME = "Ceylon Demo Textiles (Pvt) Ltd";
/** Sri Lankan financial year. Every demo activity starts inside it: outside rows are hidden (inPeriod). */
export const DEMO_PERIOD: Period = { start: "2025-04-01", end: "2026-03-31" };

const SITES = [
  { id: "demo-site-colombo", name: "Colombo HQ", address: "Colombo 03" },
  { id: "demo-site-kandy", name: "Kandy Factory", address: "Kandy" },
  { id: "demo-site-galle", name: "Galle Depot", address: "Galle" },
] as const;
const [COLOMBO, KANDY, GALLE] = SITES.map((s) => s.id);

type Line = { siteId: string; factorId: FactorId; unit: Unit; quantity: number; start: string; end: string };

const pad = (n: number) => String(n).padStart(2, "0");
/** Month `i` (0 = April 2025) as [first day, last day]. */
function month(i: number): [string, string] {
  const y = 2025 + Math.floor((3 + i) / 12);
  const m = ((3 + i) % 12) + 1;
  return [`${y}-${pad(m)}-01`, `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`];
}
/** A run of `count` consecutive billing windows of `months` months each, starting April 2025. */
function windows(count: number, months: number): [string, string][] {
  return Array.from({ length: count }, (_, k) => [month(k * months)[0], month(k * months + months - 1)[1]]);
}
const lines = (
  siteId: string,
  factorId: FactorId,
  unit: Unit,
  quantity: number,
  count: number,
  months: number,
): Line[] => windows(count, months).map(([start, end]) => ({ siteId, factorId, unit, quantity, start, end }));

/** Round quantities, so the totals can be checked by hand (see demo-data.test.ts). */
const DEMO_LINES: Line[] = [
  ...lines(COLOMBO, "LK_GRID_AVG", "kWh", 3000, 12, 1), //   36,000 kWh
  ...lines(KANDY, "LK_GRID_AVG", "kWh", 9000, 12, 1), //    108,000 kWh
  ...lines(KANDY, "IPCC_DIESEL_STATIONARY", "L", 500, 4, 3), // generator, 2,000 L
  ...lines(COLOMBO, "IPCC_PETROL_MOBILE", "L", 150, 6, 2), //   vehicles, 900 L
  ...lines(GALLE, "IPCC_DIESEL_MOBILE", "L", 300, 4, 3), //     delivery trucks, 1,200 L
  ...lines(KANDY, "IPCC_LPG_STATIONARY", "kg", 75, 4, 3), //    canteen, 300 kg
];

export type DemoData = { company: Company; sites: Site[]; activities: Activity[]; auditEvents: AuditEvent[] };

/** `uid` is the demo Google account's Firebase uid (company id === uid). `now` is injected for tests. */
export function buildDemoData(uid: string, now: string): DemoData {
  const company: Company = { id: uid, name: DEMO_COMPANY_NAME, ownerUid: uid, reportingPeriod: DEMO_PERIOD, createdAt: now };
  const sites: Site[] = SITES.map((s) => ({ ...s, companyId: uid }));

  const activities: Activity[] = [];
  const auditEvents: AuditEvent[] = [];
  DEMO_LINES.forEach((line, i) => {
    const factor = SEED_FACTORS.find((f) => f.id === line.factorId);
    if (!factor) throw new Error(`Demo uses factor ${line.factorId}, which is not in SEED_FACTORS`);
    const result = computeEmissions({ quantity: line.quantity, unit: line.unit, factor });
    const n = String(i + 1).padStart(3, "0");
    const activity: Activity = {
      id: `demo-act-${n}`,
      companyId: uid,
      siteId: line.siteId,
      sourceDocumentId: null,
      extractionId: null,
      category: factor.category,
      scope: CATEGORY_SCOPE[factor.category],
      periodStart: line.start,
      periodEnd: line.end,
      quantity: line.quantity,
      unit: line.unit,
      amountLkr: null,
      factorId: result.factorId,
      factorVersion: result.factorVersion,
      tCO2e: result.tCO2e,
      classificationReason: "Demo data (manual entry, no document)",
      entryMethod: "manual",
      confirmedBy: uid,
      confirmedAt: now,
      createdAt: now,
    };
    activities.push(activity);
    auditEvents.push({
      id: `demo-audit-${n}`,
      companyId: uid,
      actorUid: uid,
      action: "activity.confirmed",
      entityType: "activity",
      entityId: activity.id,
      at: now,
      details: {
        factorId: activity.factorId,
        factorVersion: activity.factorVersion,
        tCO2e: activity.tCO2e,
        sourceDocumentId: null,
        entryMethod: "manual",
      },
    });
  });
  return { company, sites, activities, auditEvents };
}
