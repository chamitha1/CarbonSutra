import { describe, expect, it } from "vitest";
import { SEED_FACTORS } from "@/lib/engine/factors";
import { EmissionFactorSchema, factorDocId } from "@/types/domain";
import { zodCodec } from "./collections";

describe("zodCodec on emission factors", () => {
  // seedFactors stores each factor under the doc id FACTOR_ID@version, and fromFirestore receives that doc id.
  it.each(SEED_FACTORS.map((f) => [factorDocId(f), f] as const))("reads back the seeded doc %s", (docId, factor) => {
    const stored = { ...factor } as Record<string, unknown>;
    const read = zodCodec(EmissionFactorSchema).fromFirestore(docId, stored);
    expect(read).toEqual(factor);
  });
});
