/**
 * Route logic for share links (POST/DELETE /api/share, GET /api/share/[token]).
 * A share link is a read-only buyer view of one period's report. Its Firestore id is an
 * unguessable token; revoking sets revokedAt, after which the public read returns not found.
 * Creation and revocation each write an AuditEvent. deps.ts wires Firestore.
 */
import type { ReportData } from "@/types/api";
import type { AuditEvent, PeriodId, ShareLink } from "@/types/domain";

export type RevokeDecision = { kind: "revoke"; revokedAt: string; auditEvent: AuditEvent } | ShareFailure;

export type ShareDeps = {
  /** Writes the link and its audit event atomically. */
  createLink(link: ShareLink, auditEvent: AuditEvent): Promise<void>;
  /**
   * Reads the link inside a transaction, asks `decide`, and on "revoke" writes revokedAt and the
   * audit event in that same transaction, so two concurrent revokes cannot both pass the check.
   */
  revokeLink(token: string, decide: (link: ShareLink | null) => RevokeDecision): Promise<RevokeDecision>;
  getLink(token: string): Promise<ShareLink | null>;
  loadReport(companyId: string, period: PeriodId): Promise<ReportData | null>;
  /** Unguessable, URL-safe token of at least 20 characters. */
  newToken(): string;
  newId(): string;
  now(): string;
};

export type ShareFailure = { kind: "not_found" | "conflict"; error: string };

const notFound: ShareFailure = { kind: "not_found", error: "Share link not found" };

export async function createShare(
  deps: ShareDeps,
  companyId: string,
  actorUid: string,
  period: PeriodId,
): Promise<{ kind: "created"; link: ShareLink }> {
  const at = deps.now();
  const link: ShareLink = {
    id: deps.newToken(),
    companyId,
    period,
    createdBy: actorUid,
    createdAt: at,
    revokedAt: null,
  };
  await deps.createLink(link, {
    id: deps.newId(),
    companyId,
    actorUid,
    action: "share.created",
    entityType: "share",
    entityId: link.id,
    at,
    details: { period },
  });
  return { kind: "created", link };
}

/** Only the owning company can revoke, and only once. Someone else's token reads as not found. */
export async function revokeShare(
  deps: ShareDeps,
  companyId: string,
  actorUid: string,
  token: string,
): Promise<RevokeDecision> {
  const at = deps.now();
  const auditId = deps.newId();
  return deps.revokeLink(token, (link) => {
    if (!link || link.companyId !== companyId) return notFound;
    if (link.revokedAt) return { kind: "conflict", error: "Share link is already revoked" };
    return {
      kind: "revoke",
      revokedAt: at,
      auditEvent: {
        id: auditId,
        companyId,
        actorUid,
        action: "share.revoked",
        entityType: "share",
        entityId: link.id,
        at,
        details: { period: link.period },
      },
    };
  });
}

/** Public read: a missing or revoked link is indistinguishable from a wrong token. */
export async function getSharedReport(
  deps: ShareDeps,
  token: string,
): Promise<{ kind: "report"; report: ReportData } | ShareFailure> {
  const link = await deps.getLink(token);
  if (!link || link.revokedAt) return notFound;
  const report = await deps.loadReport(link.companyId, link.period);
  return report ? { kind: "report", report } : notFound;
}
