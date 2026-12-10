/**
 * Zod schemas for every Gemini output (G1–G4). Every model response is parsed with
 * these before anything is stored or shown; a parse failure is treated as "needs review",
 * never silently accepted. Gemini never outputs emissions figures.
 */
import { z } from "zod";
import { DocTypeSchema, FactorIdSchema, IsoDate, LanguageSchema, UnitSchema } from "./domain";

/** A field the model read from a document, with its own confidence in [0, 1]. */
const read = <T extends z.ZodType>(value: T) =>
  z.object({ value: value.nullable(), confidence: z.number().min(0).max(1) });

/** Fields below this confidence send the document to the review queue. */
export const REVIEW_CONFIDENCE_THRESHOLD = 0.8;

/** G1: image/PDF → structured fields. Account numbers are masked before saving (PDPA). */
export const G1ExtractionSchema = z.object({
  docType: read(DocTypeSchema),
  supplier: read(z.string()), // e.g. "CEB", "LECO", "Ceypetco", "Litro Gas"
  accountNumber: read(z.string()), // masked to last 4 digits before persistence
  periodStart: read(IsoDate),
  periodEnd: read(IsoDate),
  quantity: read(z.number().nonnegative()),
  unit: read(UnitSchema),
  amountLkr: read(z.number().nonnegative()),
  language: read(LanguageSchema),
});
export type G1Extraction = z.infer<typeof G1ExtractionSchema>;
export type G1FieldName = keyof G1Extraction;

/** G2: a line item → one factor from the fixed enum, or "unclassifiable" (goes to review). */
export const G2ClassificationSchema = z.object({
  factorId: z.union([FactorIdSchema, z.literal("unclassifiable")]),
  reason: z.string().min(1),
});
export type G2Classification = z.infer<typeof G2ClassificationSchema>;

/** G3: report narrative drafted from computed totals only. Checked for invented numbers. */
export const G3NarrativeSchema = z.object({
  paragraph: z.string().min(1),
});
export type G3Narrative = z.infer<typeof G3NarrativeSchema>;

/** G4: questionnaire answers. Every figure must come from a tool result; otherwise "needs_data". */
export const G4AnswerSchema = z.object({
  answers: z.array(
    z.object({
      question: z.string(),
      status: z.enum(["answered", "needs_data"]),
      answer: z.string(),
      /** Names of the tools whose results the answer relies on, e.g. ["getTotals"]. */
      toolCitations: z.array(z.string()).default([]), // models often omit it on needs_data; the guard demotes an answered entry without citations
      /** What data is missing when status is "needs_data". */
      missing: z.string().optional(),
    }),
  ),
});
export type G4Answer = z.infer<typeof G4AnswerSchema>;
