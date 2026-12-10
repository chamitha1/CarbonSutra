/**
 * API route contracts. Request bodies are Zod schemas (validated in each route);
 * responses are TS types. Person A builds UI against these; Person B implements them.
 *
 * Auth: every route except GET /api/share/[token] expects
 *   Authorization: Bearer <Firebase ID token>
 *
 * Flow: upload (client → Storage + SourceDocument)
 *   → POST /api/extract      (G1)  → Extraction, maybe needsReview
 *   → POST /api/classify     (G2)  → suggested factorId + reason
 *   → user reviews/edits in the review queue
 *   → POST /api/activities         → engine computes tCO2e, writes Activity + AuditEvent
 *   → GET  /api/ledger, GET /api/report/[period], POST /api/narrative (G3), POST /api/agent (G4)
 */
import { z } from "zod";
import {
  FactorIdSchema,
  IsoDate,
  PeriodIdSchema,
  UnitSchema,
  type Activity,
  type Category,
  type Company,
  type EmissionFactor,
  type Period,
  type Scope,
} from "./domain";
import { G1ExtractionSchema, type G2Classification, type G4Answer } from "./ai";

export type ApiError = { error: string; details?: unknown };

/** A stored G1 result. Schema so client reads of extractions/{id} are validated like other collections. */
export const ExtractionSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  sourceDocumentId: z.string(),
  model: z.string(),
  fields: G1ExtractionSchema, // accountNumber already masked
  needsReview: z.boolean(),
  lowConfidenceFields: z.array(G1ExtractionSchema.keyof()),
  cached: z.boolean(), // true when served from the file-hash cache
  createdAt: z.string(),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

// POST /api/extract
export const ExtractRequestSchema = z.object({ sourceDocumentId: z.string() });
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
export type ExtractResponse = { extraction: Extraction };

// POST /api/classify
export const ClassifyRequestSchema = z.object({ extractionId: z.string() });
export type ClassifyRequest = z.infer<typeof ClassifyRequestSchema>;
export type ClassifyResponse = { classification: G2Classification };

// POST /api/activities: confirm a reviewed extraction, or manual entry (G1/G2 fallback)
export const CreateActivityRequestSchema = z.object({
  siteId: z.string(),
  sourceDocumentId: z.string().nullable(),
  extractionId: z.string().nullable(),
  factorId: FactorIdSchema,
  periodStart: IsoDate,
  periodEnd: IsoDate,
  quantity: z.number().nonnegative(),
  unit: UnitSchema,
  amountLkr: z.number().nonnegative().nullable(),
  classificationReason: z.string().nullable(),
  entryMethod: z.enum(["ai", "manual"]),
});
export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;
export type CreateActivityResponse = { activity: Activity };

// GET /api/ledger?period=<PeriodId>
export type LedgerRow = Activity & {
  siteName: string;
  sourceFileName: string | null;
  factorSourceTitle: string;
  factorSourceUrl: string;
};
export type LedgerResponse = { period: Period; rows: LedgerRow[] };

// GET /api/report/[period]
export type ReportTotals = { scope1: number; scope2: number; total: number }; // tCO2e
export type ReportData = {
  company: Pick<Company, "id" | "name">;
  period: Period;
  totals: ReportTotals;
  bySite: { siteId: string; siteName: string; scope1: number; scope2: number; total: number }[];
  byCategory: { category: Category; scope: Scope; quantity: number; unit: string; tCO2e: number }[];
  factorsUsed: EmissionFactor[];
  methodology: string;
  /** Data gaps, e.g. a site with no electricity bill for some months. */
  missingData: string[];
  activityCount: number;
  generatedAt: string;
};
export type ReportResponse = ReportData;

// POST /api/narrative (G3)
export const NarrativeRequestSchema = z.object({ period: PeriodIdSchema });
export type NarrativeRequest = z.infer<typeof NarrativeRequestSchema>;
/** source "fallback" = totals-only template, used when G3 fails the number check. */
export type NarrativeResponse = { paragraph: string; source: "gemini" | "fallback"; totals: ReportTotals };

// POST /api/agent (G4)
export const AgentRequestSchema = z.object({
  period: PeriodIdSchema,
  questionnaire: z.string().min(1).max(20_000),
});
export type AgentRequest = z.infer<typeof AgentRequestSchema>;
export type AgentResponse = G4Answer & { runner: "adk" | "function-calling" };

// POST /api/share → create; DELETE /api/share?token=… → revoke (owned by Person A)
export const CreateShareRequestSchema = z.object({ period: PeriodIdSchema });
export type CreateShareRequest = z.infer<typeof CreateShareRequestSchema>;
export type CreateShareResponse = { token: string; url: string };
export type RevokeShareResponse = { revoked: true };

// GET /api/share/[token] → public read-only report (no auth)
export type SharedReportResponse = ReportData;
