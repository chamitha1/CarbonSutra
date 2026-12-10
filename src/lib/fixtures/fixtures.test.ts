import { describe, expect, it } from "vitest";
import {
  ActivitySchema,
  AuditEventSchema,
  CompanySchema,
  EmissionFactorSchema,
  SiteSchema,
  SourceDocumentSchema,
} from "@/types/domain";
import { ExtractionSchema } from "@/types/api";
import { G1ExtractionSchema, G2ClassificationSchema, G3NarrativeSchema, G4AnswerSchema } from "@/types/ai";
import {
  fixtureActivities,
  fixtureAgentAnswer,
  fixtureAuditEvents,
  fixtureClassification,
  fixtureCompany,
  fixtureDocuments,
  fixtureExtractions,
  fixtureFactors,
  fixtureNarrative,
  fixtureSites,
} from ".";

describe("fixtures match the shared schemas", () => {
  it("domain fixtures parse", () => {
    expect(() => CompanySchema.parse(fixtureCompany)).not.toThrow();
    fixtureSites.forEach((s) => SiteSchema.parse(s));
    fixtureDocuments.forEach((d) => SourceDocumentSchema.parse(d));
    fixtureFactors.forEach((f) => EmissionFactorSchema.parse(f));
    fixtureActivities.forEach((a) => ActivitySchema.parse(a));
    fixtureAuditEvents.forEach((e) => AuditEventSchema.parse(e));
  });

  it("Gemini output fixtures parse", () => {
    fixtureExtractions.forEach((e) => G1ExtractionSchema.parse(e.fields));
    fixtureExtractions.forEach((e) => ExtractionSchema.parse(e));
    G2ClassificationSchema.parse(fixtureClassification);
    G3NarrativeSchema.parse({ paragraph: fixtureNarrative.paragraph });
    G4AnswerSchema.parse(fixtureAgentAnswer);
  });

  it("G2 rejects a factor id outside the fixed enum", () => {
    expect(G2ClassificationSchema.safeParse({ factorId: "MADE_UP_FACTOR", reason: "x" }).success).toBe(false);
  });
});
