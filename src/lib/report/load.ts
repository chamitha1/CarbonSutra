/**
 * Route logic for GET /api/ledger and GET /api/report/[period]: loads a company's data through
 * injected readers, then hands it to the pure builders. deps.ts wires Firestore.
 */
import type { LedgerResponse, LedgerRow, ReportData } from "@/types/api";
import type { Activity, Company, EmissionFactor, Period, Site, SourceDocument } from "@/types/domain";
import { buildReport, inPeriod } from "./build";

export type ReportDeps = {
  getCompany(companyId: string): Promise<Company | null>;
  listSites(companyId: string): Promise<Site[]>;
  listActivities(companyId: string): Promise<Activity[]>;
  listDocuments(companyId: string): Promise<SourceDocument[]>;
  /** Every seeded factor version. */
  listFactors(): Promise<EmissionFactor[]>;
  now(): string;
};

type Failure = { kind: "not_found" | "invalid"; error: string };
export type LedgerOutcome = { kind: "ledger"; ledger: LedgerResponse } | Failure;
export type ReportOutcome = { kind: "report"; report: ReportData } | Failure;

/** `period` null means the company's own reporting period. */
async function loadCompany(
  deps: ReportDeps,
  companyId: string,
  period: Period | null,
): Promise<{ company: Company; period: Period } | Failure> {
  if (period && period.end < period.start) return { kind: "invalid", error: "Period ends before it starts" };
  const company = await deps.getCompany(companyId);
  if (!company) return { kind: "not_found", error: "Company not found" };
  return { company, period: period ?? company.reportingPeriod };
}

export async function loadLedger(deps: ReportDeps, companyId: string, requested: Period | null): Promise<LedgerOutcome> {
  const loaded = await loadCompany(deps, companyId, requested);
  if ("kind" in loaded) return loaded;
  const { period } = loaded;

  const [sites, activities, documents, factors] = await Promise.all([
    deps.listSites(companyId),
    deps.listActivities(companyId),
    deps.listDocuments(companyId),
    deps.listFactors(),
  ]);
  const siteName = new Map(sites.map((s) => [s.id, s.name]));
  const fileName = new Map(documents.map((d) => [d.id, d.fileName]));
  const factor = new Map(factors.map((f) => [`${f.id}@${f.version}`, f]));

  const rows: LedgerRow[] = activities
    .filter((a) => inPeriod(a, period))
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart) || a.id.localeCompare(b.id))
    .map((a) => {
      const f = factor.get(`${a.factorId}@${a.factorVersion}`);
      // A row must never be shown without its citation (hard rule: no factor without a source).
      if (!f) throw new Error(`Factor version not found: ${a.factorId}@${a.factorVersion} (activity ${a.id})`);
      return {
        ...a,
        siteName: siteName.get(a.siteId) ?? a.siteId,
        sourceFileName: a.sourceDocumentId ? (fileName.get(a.sourceDocumentId) ?? null) : null,
        factorSourceTitle: f.sourceTitle,
        factorSourceUrl: f.sourceUrl,
      };
    });
  return { kind: "ledger", ledger: { period, rows } };
}

export async function loadReport(deps: ReportDeps, companyId: string, requested: Period | null): Promise<ReportOutcome> {
  const loaded = await loadCompany(deps, companyId, requested);
  if ("kind" in loaded) return loaded;
  const { company, period } = loaded;

  const [sites, activities, factors] = await Promise.all([
    deps.listSites(companyId),
    deps.listActivities(companyId),
    deps.listFactors(),
  ]);
  const report = buildReport({ company, period, sites, activities, factors, generatedAt: deps.now() });
  return { kind: "report", report };
}
