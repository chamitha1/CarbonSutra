/**
 * Pure helpers for company and site setup (no Firebase), so they can be unit-tested.
 */
import type { Company, Period } from "@/types/domain";

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** The last completed Sri Lankan financial year (1 April – 31 March) before `today`. */
export function defaultReportingPeriod(today: Date): Period {
  const y = today.getUTCFullYear();
  // From 1 April (month index 3) on, the year that ended this 31 March is the last completed one.
  const endYear = today.getUTCMonth() >= 3 ? y : y - 1;
  return { start: iso(endYear - 1, 4, 1), end: iso(endYear, 3, 31) };
}

/**
 * Returns an error message, or null when the period is a valid 12-month financial year.
 * Strictly 12 months for the MVP; allowing a range (e.g. a short first year) is planned for V2.
 */
export function validatePeriod(p: Period): string | null {
  if (!p.start || !p.end) return "Start and end dates are required.";
  if (p.end <= p.start) return "The end date must be after the start date.";
  // A 12-month period ends the day before the same date one year later.
  const expected = new Date(`${p.start}T00:00:00Z`);
  expected.setUTCFullYear(expected.getUTCFullYear() + 1);
  expected.setUTCDate(expected.getUTCDate() - 1);
  if (expected.toISOString().slice(0, 10) !== p.end) {
    return "The reporting period must be exactly 12 months, matching your financial year.";
  }
  return null;
}

const normalise = (s: string) => s.trim().toLowerCase();

/** Returns an error message, or null when `name` can be used for a new or renamed site. */
export function validateSiteName(name: string, otherNames: string[]): string | null {
  if (!name.trim()) return "A site name is required.";
  if (otherNames.some((n) => normalise(n) === normalise(name))) return "A site with this name already exists.";
  return null;
}

export type CompanyInput = { name: string; reportingPeriod: Period };

/** One company per user: the company id is the owner's uid. */
export function buildCompany(uid: string, input: CompanyInput, now: Date): Company {
  return {
    id: uid,
    ownerUid: uid,
    name: input.name.trim(),
    reportingPeriod: input.reportingPeriod,
    createdAt: now.toISOString(),
  };
}
