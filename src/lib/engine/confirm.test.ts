import { describe, expect, it } from "vitest";
import { confirmActivity, DocumentAlreadyConfirmedError, type ConfirmDeps } from "./confirm";
import { SEED_FACTORS } from "./factors";
import type { Activity, AuditEvent, SourceDocument } from "@/types/domain";
import type { CreateActivityRequest } from "@/types/api";

const doc: SourceDocument = {
  id: "d1",
  companyId: "c1",
  siteId: "s1",
  storagePath: "companies/c1/documents/d1/bill.jpg",
  fileName: "bill.jpg",
  mimeType: "image/jpeg",
  sha256: "x",
  status: "extracted",
  uploadedBy: "c1",
  uploadedAt: "2025-05-01T00:00:00.000Z",
};

const request: CreateActivityRequest = {
  siteId: "s1",
  sourceDocumentId: "d1",
  extractionId: "e1",
  factorId: "LK_GRID_AVG",
  periodStart: "2025-04-01",
  periodEnd: "2025-04-30",
  quantity: 1250,
  unit: "kWh",
  amountLkr: 68750,
  classificationReason: "CEB bill in kWh",
  entryMethod: "ai",
};

function setup(over: Partial<ConfirmDeps> = {}) {
  const committed: { activity: Activity; auditEvent: AuditEvent; documentId: string | null }[] = [];
  const deps: ConfirmDeps = {
    getCurrentFactor: async (id) => SEED_FACTORS.find((f) => f.id === id) ?? null,
    siteExists: async (_c, id) => id === "s1",
    getDocument: async (_c, id) => (id === "d1" ? doc : null),
    getExtraction: async (_c, id) => (id === "e1" ? { sourceDocumentId: "d1" } : null),
    commit: async (w) => void committed.push(w),
    now: () => "2025-05-02T00:00:00.000Z",
    newId: (() => {
      let n = 0;
      return () => `id-${++n}`;
    })(),
    ...over,
  };
  return { deps, committed };
}

describe("confirmActivity", () => {
  it("computes tCO2e with the engine, pins factor version, records the confirmer", async () => {
    const { deps, committed } = setup();
    const r = await confirmActivity(deps, "c1", "u1", request);
    expect(r.kind).toBe("activity");
    if (r.kind !== "activity") return;
    // 1250 kWh = 1.25 MWh × 0.4242 tCO2/MWh = 0.53025 (worked by hand)
    expect(r.activity.tCO2e).toBeCloseTo(0.53025, 10);
    expect(r.activity).toMatchObject({
      companyId: "c1",
      factorId: "LK_GRID_AVG",
      factorVersion: "2023.1",
      category: "grid_electricity",
      scope: 2,
      confirmedBy: "u1",
      confirmedAt: "2025-05-02T00:00:00.000Z",
    });
    expect(committed).toHaveLength(1);
  });

  it("writes an activity.confirmed audit event and marks the document confirmed in one commit", async () => {
    const { deps, committed } = setup();
    const r = await confirmActivity(deps, "c1", "u1", request);
    if (r.kind !== "activity") throw new Error("unexpected");
    const w = committed[0];
    expect(w.documentId).toBe("d1");
    expect(w.auditEvent).toMatchObject({
      companyId: "c1",
      actorUid: "u1",
      action: "activity.confirmed",
      entityType: "activity",
      entityId: r.activity.id,
      at: "2025-05-02T00:00:00.000Z",
    });
  });

  it("manual entry without a document leaves no document to update", async () => {
    const { deps, committed } = setup();
    const r = await confirmActivity(deps, "c1", "u1", {
      ...request,
      sourceDocumentId: null,
      extractionId: null,
      entryMethod: "manual",
    });
    expect(r.kind).toBe("activity");
    expect(committed[0].documentId).toBeNull();
  });

  it("rejects a unit that does not fit the factor, writing nothing", async () => {
    const { deps, committed } = setup();
    const r = await confirmActivity(deps, "c1", "u1", { ...request, unit: "L" });
    expect(r).toMatchObject({ kind: "rejected", status: 422 });
    expect(committed).toHaveLength(0);
  });

  it("rejects a factor with no seeded version", async () => {
    const { deps, committed } = setup({ getCurrentFactor: async () => null });
    const r = await confirmActivity(deps, "c1", "u1", request);
    expect(r).toMatchObject({ kind: "rejected", status: 422 });
    expect(committed).toHaveLength(0);
  });

  it("rejects a site, document or extraction the company does not own", async () => {
    for (const over of [
      { siteExists: async () => false },
      { getDocument: async () => null },
      { getExtraction: async () => null },
    ]) {
      const { deps, committed } = setup(over);
      expect(await confirmActivity(deps, "c1", "u1", request)).toMatchObject({ kind: "rejected", status: 404 });
      expect(committed).toHaveLength(0);
    }
  });

  it("rejects confirming a document that is already confirmed (no double counting)", async () => {
    const { deps, committed } = setup({ getDocument: async () => ({ ...doc, status: "confirmed" }) });
    expect(await confirmActivity(deps, "c1", "u1", request)).toMatchObject({ kind: "rejected", status: 409 });
    expect(committed).toHaveLength(0);
  });

  it("rejects a period that ends before it starts", async () => {
    const { deps } = setup();
    const r = await confirmActivity(deps, "c1", "u1", { ...request, periodStart: "2025-05-01", periodEnd: "2025-04-01" });
    expect(r).toMatchObject({ kind: "rejected", status: 400 });
  });

  it("rejects an extraction that belongs to a different document", async () => {
    const { deps, committed } = setup({ getExtraction: async () => ({ sourceDocumentId: "other" }) });
    expect(await confirmActivity(deps, "c1", "u1", request)).toMatchObject({ kind: "rejected", status: 400 });
    expect(committed).toHaveLength(0);
  });

  it("rejects an AI entry with no extraction", async () => {
    const { deps } = setup();
    const r = await confirmActivity(deps, "c1", "u1", { ...request, extractionId: null });
    expect(r).toMatchObject({ kind: "rejected", status: 400 });
  });

  it("rejects an AI entry for a document that was never extracted, but allows manual entry", async () => {
    const { deps } = setup({ getDocument: async () => ({ ...doc, status: "uploaded" }) });
    expect(await confirmActivity(deps, "c1", "u1", request)).toMatchObject({ kind: "rejected", status: 409 });
    const manual = await confirmActivity(deps, "c1", "u1", { ...request, extractionId: null, entryMethod: "manual" });
    expect(manual.kind).toBe("activity");
  });

  it("maps a concurrent confirm lost at commit time to 409", async () => {
    const { deps } = setup({
      commit: async () => {
        throw new DocumentAlreadyConfirmedError();
      },
    });
    expect(await confirmActivity(deps, "c1", "u1", request)).toMatchObject({ kind: "rejected", status: 409 });
  });

  it("rejects booking a document to a different site than it was uploaded for", async () => {
    const { deps, committed } = setup({ siteExists: async () => true });
    const r = await confirmActivity(deps, "c1", "u1", { ...request, siteId: "s2" });
    expect(r).toMatchObject({ kind: "rejected", status: 400 });
    expect(committed).toHaveLength(0);
  });
});
