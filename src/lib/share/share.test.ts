import { describe, expect, it } from "vitest";
import { createShare, getSharedReport, revokeShare, type ShareDeps } from "./share";
import { fixtureCompany, fixturePeriodId, fixtureReport } from "@/lib/fixtures";
import type { AuditEvent, ShareLink } from "@/types/domain";

const TOKEN = "tok_0123456789abcdefghijklmnop";
const NOW = "2026-12-10T10:00:00.000Z";

/** In-memory store standing in for Firestore; revokeLink applies the decision like the transaction does. */
function fakeDeps(initial: ShareLink[] = []) {
  const links = new Map(initial.map((l) => [l.id, l]));
  const audit: AuditEvent[] = [];
  const deps: ShareDeps = {
    createLink: async (link, event) => {
      links.set(link.id, link);
      audit.push(event);
    },
    revokeLink: async (token, decide) => {
      const link = links.get(token) ?? null;
      const decision = decide(link);
      if (decision.kind === "revoke" && link) {
        links.set(token, { ...link, revokedAt: decision.revokedAt });
        audit.push(decision.auditEvent);
      }
      return decision;
    },
    getLink: async (token) => links.get(token) ?? null,
    loadReport: async (companyId) => (companyId === fixtureCompany.id ? fixtureReport : null),
    newToken: () => TOKEN,
    newId: () => `audit-${audit.length + 1}`,
    now: () => NOW,
  };
  return { deps, links, audit };
}

const activeLink: ShareLink = {
  id: TOKEN,
  companyId: fixtureCompany.id,
  period: fixturePeriodId,
  createdBy: "demo-user",
  createdAt: NOW,
  revokedAt: null,
};

describe("createShare", () => {
  it("stores an active link under the new token and audits share.created", async () => {
    const { deps, links, audit } = fakeDeps();
    const out = await createShare(deps, fixtureCompany.id, "demo-user", fixturePeriodId);

    expect(out.link).toEqual(activeLink);
    expect(links.get(TOKEN)).toEqual(activeLink);
    expect(audit).toEqual([
      expect.objectContaining({
        action: "share.created",
        entityType: "share",
        entityId: TOKEN,
        actorUid: "demo-user",
        companyId: fixtureCompany.id,
        details: { period: fixturePeriodId },
      }),
    ]);
  });
});

describe("revokeShare", () => {
  it("sets revokedAt and audits share.revoked", async () => {
    const { deps, links, audit } = fakeDeps([activeLink]);
    const out = await revokeShare(deps, fixtureCompany.id, "demo-user", TOKEN);

    expect(out.kind).toBe("revoke");
    expect(links.get(TOKEN)?.revokedAt).toBe(NOW);
    expect(audit).toEqual([expect.objectContaining({ action: "share.revoked", entityId: TOKEN })]);
  });

  it("treats another company's token as not found and writes nothing", async () => {
    const { deps, links, audit } = fakeDeps([activeLink]);
    const out = await revokeShare(deps, "other-company", "intruder", TOKEN);

    expect(out.kind).toBe("not_found");
    expect(links.get(TOKEN)?.revokedAt).toBeNull();
    expect(audit).toEqual([]);
  });

  it("returns not found for an unknown token", async () => {
    const { deps } = fakeDeps();
    expect((await revokeShare(deps, fixtureCompany.id, "demo-user", TOKEN)).kind).toBe("not_found");
  });

  it("refuses a second revoke without a second audit event", async () => {
    const { deps, audit } = fakeDeps([{ ...activeLink, revokedAt: NOW }]);
    const out = await revokeShare(deps, fixtureCompany.id, "demo-user", TOKEN);

    expect(out.kind).toBe("conflict");
    expect(audit).toEqual([]);
  });
});

describe("getSharedReport", () => {
  it("returns the period's report for an active link", async () => {
    const { deps } = fakeDeps([activeLink]);
    expect(await getSharedReport(deps, TOKEN)).toEqual({ kind: "report", report: fixtureReport });
  });

  it("stops working once the link is revoked", async () => {
    const { deps } = fakeDeps([activeLink]);
    await revokeShare(deps, fixtureCompany.id, "demo-user", TOKEN);
    expect((await getSharedReport(deps, TOKEN)).kind).toBe("not_found");
  });

  it("returns not found for an unknown token", async () => {
    const { deps } = fakeDeps();
    expect((await getSharedReport(deps, "nope-nope-nope-nope-nope")).kind).toBe("not_found");
  });
});
