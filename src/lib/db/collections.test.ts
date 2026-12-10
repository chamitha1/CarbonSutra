import { describe, expect, it } from "vitest";
import {
  fixtureActivities,
  fixtureAuditEvents,
  fixtureCompany,
  fixtureDocuments,
  fixtureSites,
} from "@/lib/fixtures";
import { SEED_FACTORS } from "@/lib/engine/factors";
import {
  ActivitySchema,
  AuditEventSchema,
  CompanySchema,
  EmissionFactorSchema,
  SiteSchema,
  SourceDocumentSchema,
  factorDocId,
} from "@/types/domain";
import { zodCodec } from "./collections";

/**
 * Write with the real codec and key, read back with the same codec: a doc id that differs from the
 * stored `id` field (emission factors live at FACTOR_ID@version) would otherwise break every read.
 */
function roundTrips<T extends { id: string }>(
  name: string,
  schema: Parameters<typeof zodCodec>[0],
  models: readonly T[],
  docId: (model: T) => string = (m) => m.id,
) {
  describe(name, () => {
    it.each(models.map((m) => [docId(m), m] as const))("reads back doc %s", (key, model) => {
      const codec = zodCodec(schema);
      const stored = codec.toFirestore(model as never);
      expect(codec.fromFirestore(key, stored)).toEqual(model);
    });
  });
}

describe("zodCodec round trip", () => {
  roundTrips("emissionFactors", EmissionFactorSchema, SEED_FACTORS, factorDocId);
  roundTrips("companies", CompanySchema, [fixtureCompany]);
  roundTrips("sites", SiteSchema, fixtureSites);
  roundTrips("documents", SourceDocumentSchema, fixtureDocuments);
  roundTrips("activities", ActivitySchema, fixtureActivities);
  roundTrips("auditEvents", AuditEventSchema, fixtureAuditEvents);
});
