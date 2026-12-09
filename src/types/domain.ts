/**
 * Shared domain types. Zod schemas are the source of truth; TS types are inferred.
 * Changes here go through a small dedicated PR announced to the other developer.
 * Vocabulary: see GLOSSARY.md.
 *
 * Dates are ISO strings ("YYYY-MM-DD" for calendar dates, full ISO for timestamps)
 * so the same shapes work in the client SDK, firebase-admin and JSON responses.
 */
import { z } from "zod";

export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
export const IsoTimestamp = z.string().datetime({ offset: true });

export const ScopeSchema = z.union([z.literal(1), z.literal(2)]);
export type Scope = z.infer<typeof ScopeSchema>;

/** What kind of emission source an Activity is. Scope 3 is out of scope today. */
export const CategorySchema = z.enum([
  "grid_electricity", // Scope 2
  "diesel_stationary", // Scope 1, generators
  "diesel_mobile", // Scope 1, vehicles
  "petrol_mobile", // Scope 1, vehicles
  "lpg_stationary", // Scope 1, cooking/heating
]);
export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_SCOPE: Record<Category, Scope> = {
  grid_electricity: 2,
  diesel_stationary: 1,
  diesel_mobile: 1,
  petrol_mobile: 1,
  lpg_stationary: 1,
};

/** Fixed enum of emission factors. G2 classification may only output one of these (or "unclassifiable"). */
export const FactorIdSchema = z.enum([
  "LK_GRID_AVG", // SLSEA Energy Balance average grid factor (NOT combined margin)
  "IPCC_DIESEL_STATIONARY",
  "IPCC_DIESEL_MOBILE",
  "IPCC_PETROL_MOBILE",
  "IPCC_LPG_STATIONARY",
]);
export type FactorId = z.infer<typeof FactorIdSchema>;

export const FACTOR_CATEGORY: Record<FactorId, Category> = {
  LK_GRID_AVG: "grid_electricity",
  IPCC_DIESEL_STATIONARY: "diesel_stationary",
  IPCC_DIESEL_MOBILE: "diesel_mobile",
  IPCC_PETROL_MOBILE: "petrol_mobile",
  IPCC_LPG_STATIONARY: "lpg_stationary",
};

/** Units an Activity quantity can be recorded in. The engine normalises between them. */
export const UnitSchema = z.enum(["kWh", "MWh", "L", "kg"]);
export type Unit = z.infer<typeof UnitSchema>;

export const DocTypeSchema = z.enum(["electricity_bill", "fuel_receipt", "lpg_invoice", "other"]);
export type DocType = z.infer<typeof DocTypeSchema>;

export const LanguageSchema = z.enum(["en", "si", "ta"]);
export type Language = z.infer<typeof LanguageSchema>;

/** Reporting period, same as the company's financial statements. Id format: "YYYY-MM-DD_YYYY-MM-DD". */
export const PeriodSchema = z.object({ start: IsoDate, end: IsoDate });
export type Period = z.infer<typeof PeriodSchema>;
export const PeriodIdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/);
export type PeriodId = z.infer<typeof PeriodIdSchema>;
export const periodId = (p: Period): PeriodId => `${p.start}_${p.end}`;
export const parsePeriodId = (id: PeriodId): Period => {
  const [start, end] = id.split("_");
  return { start, end };
};

/** One company per user today (no multi-tenancy): company id === owner's Firebase uid. */
export const CompanySchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  ownerUid: z.string(),
  reportingPeriod: PeriodSchema,
  createdAt: IsoTimestamp,
});
export type Company = z.infer<typeof CompanySchema>;

export const SiteSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  name: z.string().min(1),
  address: z.string().optional(),
});
export type Site = z.infer<typeof SiteSchema>;

export const DocumentStatusSchema = z.enum([
  "uploaded",
  "extracting",
  "needs_review",
  "extracted",
  "confirmed",
  "failed",
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

/** An uploaded bill/receipt/invoice. The file lives in the private document store, never in the repo. */
export const SourceDocumentSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  siteId: z.string(),
  /** Pathname in the private store (see src/lib/storage documentKey), never a URL. */
  storagePath: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  sha256: z.string(),
  status: DocumentStatusSchema,
  uploadedBy: z.string(),
  uploadedAt: IsoTimestamp,
});
export type SourceDocument = z.infer<typeof SourceDocumentSchema>;

/** A versioned, cited emission factor. Never add a value without sourceUrl + sourceLocator. */
export const EmissionFactorSchema = z.object({
  id: FactorIdSchema,
  version: z.string(), // e.g. "2023.1"
  value: z.number().positive(),
  /** Unit of `value`, e.g. "tCO2/MWh", "kgCO2e/L", "kgCO2e/kg". */
  unit: z.string(),
  /** Activity unit the factor applies to (before normalisation). */
  activityUnit: UnitSchema,
  scope: ScopeSchema,
  category: CategorySchema,
  basis: z.string(), // e.g. "location-based grid average", "IPCC 2006 default, tier 1"
  gases: z.array(z.enum(["CO2", "CH4", "N2O"])),
  year: z.number().int(),
  gwpSet: z.enum(["AR4", "AR5", "AR6", "n/a"]),
  sourceTitle: z.string(),
  sourceUrl: z.string().url(),
  sourceLocator: z.string(), // page / table reference
  notes: z.string().optional(),
});
export type EmissionFactor = z.infer<typeof EmissionFactorSchema>;
export const factorDocId = (f: Pick<EmissionFactor, "id" | "version">) => `${f.id}@${f.version}`;

/** A ledger row. tCO2e is ALWAYS computed by the engine, never by the AI. */
export const ActivitySchema = z.object({
  id: z.string(),
  companyId: z.string(),
  siteId: z.string(),
  sourceDocumentId: z.string().nullable(), // null only for manual entry without a document
  extractionId: z.string().nullable(),
  category: CategorySchema,
  scope: ScopeSchema,
  periodStart: IsoDate,
  periodEnd: IsoDate,
  quantity: z.number().nonnegative(),
  unit: UnitSchema,
  amountLkr: z.number().nonnegative().nullable(),
  factorId: FactorIdSchema,
  factorVersion: z.string(),
  tCO2e: z.number().nonnegative(),
  classificationReason: z.string().nullable(),
  entryMethod: z.enum(["ai", "manual"]),
  confirmedBy: z.string(),
  confirmedAt: IsoTimestamp,
  createdAt: IsoTimestamp,
});
export type Activity = z.infer<typeof ActivitySchema>;

export const AuditActionSchema = z.enum([
  "document.uploaded",
  "extraction.created",
  "extraction.edited",
  "activity.confirmed",
  "activity.deleted",
  "report.generated",
  "share.created",
  "share.revoked",
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

/** Append-only audit trail (SLSSA 5000). */
export const AuditEventSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  actorUid: z.string(),
  action: AuditActionSchema,
  entityType: z.enum(["document", "extraction", "activity", "report", "share"]),
  entityId: z.string(),
  at: IsoTimestamp,
  details: z.record(z.string(), z.unknown()).default({}),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

/** Read-only buyer link to one period's report. The id is the unguessable token. */
export const ShareLinkSchema = z.object({
  id: z.string().min(20),
  companyId: z.string(),
  period: PeriodIdSchema,
  createdBy: z.string(),
  createdAt: IsoTimestamp,
  revokedAt: IsoTimestamp.nullable(),
});
export type ShareLink = z.infer<typeof ShareLinkSchema>;
