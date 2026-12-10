/**
 * The deterministic engine: the only place emissions are calculated (ADR 0001).
 * Gemini never produces or touches these numbers.
 */
import type { EmissionFactor, FactorId, Unit } from "@/types/domain";

export type ComputeInput = { quantity: number; unit: Unit; factor: EmissionFactor };
export type ComputeResult = { tCO2e: number; factorId: FactorId; factorVersion: string };

/** Thrown when the activity unit cannot be expressed in the factor's unit. */
export class UnitMismatchError extends Error {
  constructor(unit: Unit, factorUnit: string, factorId: string, expected: string | undefined) {
    super(`Unit "${unit}" does not fit factor ${factorId} (${factorUnit}); expected a quantity in "${expected}" or a unit convertible to it.`);
    this.name = "UnitMismatchError";
  }
}

/** Multiplier from an activity unit to a factor denominator unit; only same-dimension pairs convert. */
const ACTIVITY_TO_FACTOR_DENOMINATOR: Record<string, Partial<Record<Unit, number>>> = {
  MWh: { MWh: 1, kWh: 1 / 1000 },
  kWh: { kWh: 1, MWh: 1000 },
  L: { L: 1 },
  kg: { kg: 1 },
};

/** Multiplier from the factor's numerator unit to tonnes. */
const TO_TONNES: Record<string, number> = { tCO2: 1, tCO2e: 1, kgCO2: 0.001, kgCO2e: 0.001 };

export function computeEmissions({ quantity, unit, factor }: ComputeInput): ComputeResult {
  if (!Number.isFinite(quantity) || quantity < 0) throw new RangeError(`quantity must be a finite number >= 0, got ${quantity}`);
  const [numerator, denominator] = factor.unit.split("/");
  const toTonnes = TO_TONNES[numerator];
  const scale = ACTIVITY_TO_FACTOR_DENOMINATOR[denominator]?.[unit];
  if (toTonnes === undefined || scale === undefined) throw new UnitMismatchError(unit, factor.unit, factor.id, denominator);
  return { tCO2e: quantity * scale * factor.value * toTonnes, factorId: factor.id, factorVersion: factor.version };
}
