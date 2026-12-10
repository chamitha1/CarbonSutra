/**
 * The report builder: one pure function every downstream feature shares (report page, share
 * link, narrative, agent tools). It only adds up tCO2e the engine already stored on each
 * Activity; it never computes an emission itself (ADR 0001).
 */
import type { ReportData } from "@/types/api";
import {
  CategorySchema,
  FactorIdSchema,
  type Activity,
  type Category,
  type Company,
  type EmissionFactor,
  type Period,
  type Site,
  type Unit,
} from "@/types/domain";

export type ReportInput = {
  company: Pick<Company, "id" | "name">;
  period: Period;
  sites: Site[];
  /** Any activities of the company; the builder keeps those in the period. */
  activities: Activity[];
  /** Every seeded factor version; the builder picks the ones the activities pin. */
  factors: EmissionFactor[];
  generatedAt: string;
};

const METHODOLOGY =
  "GHG Protocol Corporate Standard, operational control. Scope 2 is location-based using the " +
  "Sri Lanka grid average factor; Scope 1 uses the fuel factors listed below. Emissions are " +
  "computed deterministically as activity quantity × emission factor; AI is used only to read " +
  "documents, suggest a factor category and draft text.";

/** Each category is reported in one unit, so quantities of the same category can be added. */
const REPORT_UNIT: Record<Category, Unit> = {
  grid_electricity: "kWh",
  diesel_stationary: "L",
  diesel_mobile: "L",
  petrol_mobile: "L",
  lpg_stationary: "kg",
};

/** Multiplier into the category's report unit. Only same-dimension pairs are listed. */
const TO_REPORT_UNIT: Partial<Record<Unit, Partial<Record<Unit, number>>>> = {
  kWh: { kWh: 1, MWh: 1000 },
  L: { L: 1 },
  kg: { kg: 1 },
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Rounds away binary floating-point noise (0.1 + 0.2) without hiding real precision. */
const round = (n: number) => Math.round(n * 1e9) / 1e9;

/**
 * An activity belongs to the period its bill starts in. A billing month that straddles the
 * period boundary is counted once, in the period where it begins, never in both.
 */
export const inPeriod = (a: Activity, p: Period) => a.periodStart >= p.start && a.periodStart <= p.end;

function monthsOf(p: Period): { label: string; start: string; end: string }[] {
  const months: { label: string; start: string; end: string }[] = [];
  let year = Number(p.start.slice(0, 4));
  let month = Number(p.start.slice(5, 7));
  const last = Number(p.end.slice(0, 4)) * 12 + Number(p.end.slice(5, 7));
  while (year * 12 + month <= last) {
    const mm = String(month).padStart(2, "0");
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    months.push({ label: `${MONTHS[month - 1]} ${year}`, start: `${year}-${mm}-01`, end: `${year}-${mm}-${lastDay}` });
    if (++month > 12) {
      month = 1;
      year++;
    }
  }
  return months;
}

function missingDataFor(sites: Site[], activities: Activity[], period: Period): string[] {
  const months = monthsOf(period);
  const notes: string[] = [];
  for (const site of sites) {
    const own = activities.filter((a) => a.siteId === site.id);
    if (own.length === 0) {
      notes.push(`${site.name}: no activities recorded for the period.`);
      continue;
    }
    const electricity = own.filter((a) => a.category === "grid_electricity");
    if (electricity.length === 0) {
      notes.push(`${site.name}: no electricity bills uploaded for the period.`);
      continue;
    }
    const uncovered = months.filter((m) => !electricity.some((a) => a.periodStart <= m.end && a.periodEnd >= m.start));
    if (uncovered.length > 0) {
      notes.push(`${site.name}: no electricity bill covers ${uncovered.map((m) => m.label).join(", ")}.`);
    }
  }
  return notes;
}

export function buildReport({ company, period, sites, activities: all, factors, generatedAt }: ReportInput): ReportData {
  const activities = all.filter((a) => inPeriod(a, period));

  let scope1 = 0;
  let scope2 = 0;
  // An activity whose site is gone still counts in the totals, so it gets its own row (named by id).
  const knownIds = new Set(sites.map((s) => s.id));
  const reportSites = [
    ...sites,
    ...[...new Set(activities.map((a) => a.siteId))]
      .filter((id) => !knownIds.has(id))
      .map((id) => ({ id, companyId: company.id, name: id })),
  ];
  const siteTotals = new Map(reportSites.map((s) => [s.id, { scope1: 0, scope2: 0 }]));
  const categoryTotals = new Map<Category, { quantity: number; tCO2e: number }>();
  const pinned = new Set<string>();

  for (const a of activities) {
    if (a.scope === 1) scope1 += a.tCO2e;
    else scope2 += a.tCO2e;

    const site = siteTotals.get(a.siteId);
    if (site) site[a.scope === 1 ? "scope1" : "scope2"] += a.tCO2e;

    const scale = TO_REPORT_UNIT[REPORT_UNIT[a.category]]?.[a.unit];
    if (scale === undefined) throw new Error(`Activity ${a.id}: unit ${a.unit} does not fit category ${a.category}`);
    const cat = categoryTotals.get(a.category) ?? { quantity: 0, tCO2e: 0 };
    cat.quantity += a.quantity * scale;
    cat.tCO2e += a.tCO2e;
    categoryTotals.set(a.category, cat);

    pinned.add(`${a.factorId}@${a.factorVersion}`);
  }

  const factorsUsed = FactorIdSchema.options.flatMap((id) =>
    factors
      .filter((f) => f.id === id && pinned.delete(`${f.id}@${f.version}`) === true)
      .sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true })),
  );
  if (pinned.size > 0) {
    // A ledger row cites a factor version we cannot show: refuse rather than print an uncited number.
    throw new Error(`Factor version not found: ${[...pinned].join(", ")}`);
  }

  return {
    company: { id: company.id, name: company.name },
    period,
    totals: { scope1: round(scope1), scope2: round(scope2), total: round(scope1 + scope2) },
    bySite: reportSites.map((s) => {
      const t = siteTotals.get(s.id)!;
      return {
        siteId: s.id,
        siteName: s.name,
        scope1: round(t.scope1),
        scope2: round(t.scope2),
        total: round(t.scope1 + t.scope2),
      };
    }),
    byCategory: CategorySchema.options.flatMap((category) => {
      const t = categoryTotals.get(category);
      if (!t) return [];
      const scope = activities.find((a) => a.category === category)!.scope;
      return [{ category, scope, quantity: round(t.quantity), unit: REPORT_UNIT[category], tCO2e: round(t.tCO2e) }];
    }),
    factorsUsed,
    methodology: METHODOLOGY,
    missingData: missingDataFor(sites, activities, period),
    activityCount: activities.length,
    generatedAt,
  };
}
