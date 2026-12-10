/**
 * Confirming a reviewed extraction (or a manual entry): validates the request, computes tCO2e
 * with the engine at the current factor version, and hands one atomic write to `commit`
 * (Activity + AuditEvent + source document → confirmed). The client never supplies emissions.
 */
import type { CreateActivityRequest } from "@/types/api";
import {
  CATEGORY_SCOPE,
  type Activity,
  type AuditEvent,
  type EmissionFactor,
  type FactorId,
  type SourceDocument,
} from "@/types/domain";
import { computeEmissions, UnitMismatchError } from "./compute";

export type ConfirmDeps = {
  /** Highest seeded version of the factor, or null if none is seeded. */
  getCurrentFactor(factorId: FactorId): Promise<EmissionFactor | null>;
  siteExists(companyId: string, siteId: string): Promise<boolean>;
  getDocument(companyId: string, documentId: string): Promise<SourceDocument | null>;
  extractionExists(companyId: string, extractionId: string): Promise<boolean>;
  /** Must write all three atomically. `documentId` is set to status "confirmed" when non-null. */
  commit(write: { activity: Activity; auditEvent: AuditEvent; documentId: string | null }): Promise<void>;
  now(): string;
  newId(): string;
};

export type ConfirmOutcome =
  | { kind: "activity"; activity: Activity }
  | { kind: "rejected"; status: 400 | 404 | 409 | 422; error: string };

const reject = (status: 400 | 404 | 409 | 422, error: string): ConfirmOutcome => ({ kind: "rejected", status, error });

export async function confirmActivity(
  deps: ConfirmDeps,
  companyId: string,
  actorUid: string,
  req: CreateActivityRequest,
): Promise<ConfirmOutcome> {
  if (req.periodEnd < req.periodStart) return reject(400, "periodEnd is before periodStart");

  if (!(await deps.siteExists(companyId, req.siteId))) return reject(404, "Site not found");
  if (req.extractionId && !(await deps.extractionExists(companyId, req.extractionId))) {
    return reject(404, "Extraction not found");
  }
  if (req.sourceDocumentId) {
    const doc = await deps.getDocument(companyId, req.sourceDocumentId);
    if (!doc) return reject(404, "Source document not found");
    if (doc.status === "confirmed") return reject(409, "Source document is already confirmed");
  }

  const factor = await deps.getCurrentFactor(req.factorId);
  if (!factor) return reject(422, `No seeded version of factor ${req.factorId}`);

  let result;
  try {
    result = computeEmissions({ quantity: req.quantity, unit: req.unit, factor });
  } catch (err) {
    if (err instanceof UnitMismatchError) return reject(422, err.message);
    throw err;
  }

  const at = deps.now();
  const activity: Activity = {
    id: deps.newId(),
    companyId,
    siteId: req.siteId,
    sourceDocumentId: req.sourceDocumentId,
    extractionId: req.extractionId,
    category: factor.category,
    scope: CATEGORY_SCOPE[factor.category],
    periodStart: req.periodStart,
    periodEnd: req.periodEnd,
    quantity: req.quantity,
    unit: req.unit,
    amountLkr: req.amountLkr,
    factorId: result.factorId,
    factorVersion: result.factorVersion,
    tCO2e: result.tCO2e,
    classificationReason: req.classificationReason,
    entryMethod: req.entryMethod,
    confirmedBy: actorUid,
    confirmedAt: at,
    createdAt: at,
  };
  const auditEvent: AuditEvent = {
    id: deps.newId(),
    companyId,
    actorUid,
    action: "activity.confirmed",
    entityType: "activity",
    entityId: activity.id,
    at,
    details: {
      factorId: activity.factorId,
      factorVersion: activity.factorVersion,
      tCO2e: activity.tCO2e,
      sourceDocumentId: activity.sourceDocumentId,
      entryMethod: activity.entryMethod,
    },
  };
  await deps.commit({ activity, auditEvent, documentId: req.sourceDocumentId });
  return { kind: "activity", activity };
}
