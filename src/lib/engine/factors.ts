/**
 * Seed emission factors. Every value is cited (sourceUrl + sourceLocator); research notes
 * with the full reasoning are in docs/research/factors.md.
 *
 * Scope 1 uses UK DESNZ 2026 (IPCC AR5 GWPs, 100% mineral fuel rows) as published, because
 * no IPCC 2006 Vol. 2 NCV/EF tables could be fetched. The `IPCC_*` ids are the shared enum
 * names from src/types/domain.ts; the basis and source fields say what the value really is.
 * Bumping a value means a NEW version string, never editing a published one (ADR 0001:
 * every Activity stores factorId + factorVersion).
 */
import { EmissionFactorSchema, factorDocId, type EmissionFactor } from "@/types/domain";

const SLSEA = {
  sourceTitle: "Sri Lanka Sustainable Energy Authority, Sri Lanka Energy Balance 2023",
  sourceUrl: "https://energy.gov.lk/images/energy-balance/energy-balance-2023.pdf",
};

const DESNZ = {
  sourceTitle: "UK DESNZ, Greenhouse gas reporting: conversion factors 2026 (full set)",
  sourceUrl: "https://assets.publishing.service.gov.uk/media/6a29392bade52dc0882218a8/ghg-conversion-factors-2026-full-set.xlsx",
  year: 2026,
  version: "2026.1",
  gwpSet: "AR5" as const,
  gases: ["CO2", "CH4", "N2O"] as EmissionFactor["gases"],
};

const DESNZ_NOTE =
  "UK DESNZ fuel factor used as published (AR5, 100% mineral fuel, biofuel blend excluded); " +
  "not an IPCC 2006 default. UK fuel properties, no Sri Lankan density or bio-blend check.";

export const SEED_FACTORS: EmissionFactor[] = [
  {
    ...SLSEA,
    id: "LK_GRID_AVG",
    version: "2023.1",
    value: 0.4242,
    unit: "tCO2/MWh",
    activityUnit: "kWh",
    scope: 2,
    category: "grid_electricity",
    basis: "location-based grid average emission factor (AEF); not the combined margin",
    gases: ["CO2"],
    year: 2023,
    gwpSet: "n/a",
    sourceLocator: "Chapter 9, Table 9.1 Average Emission Factor, printed p. 97 (PDF p. 116), 2023 row",
    notes:
      "CO2 only (kg CO2/kWh = tCO2/MWh). The executive summary labels 0.4242 as 2022; Table 9.1 and " +
      "the Key Energy Statistics table both give it for 2023, so Table 9.1 is cited.",
  },
  {
    ...DESNZ,
    id: "IPCC_DIESEL_STATIONARY",
    value: 2.66155,
    unit: "kgCO2e/L",
    activityUnit: "L",
    scope: 1,
    category: "diesel_stationary",
    basis: "UK DESNZ 2026, diesel (100% mineral), per litre, stationary use",
    sourceLocator: 'XLSX sheet "Fuels", row 76: Diesel (100% mineral diesel), litres',
    notes: `${DESNZ_NOTE} Same per-litre value as the mobile factor.`,
  },
  {
    ...DESNZ,
    id: "IPCC_DIESEL_MOBILE",
    value: 2.66155,
    unit: "kgCO2e/L",
    activityUnit: "L",
    scope: 1,
    category: "diesel_mobile",
    basis: "UK DESNZ 2026, diesel (100% mineral), per litre, vehicles",
    sourceLocator: 'XLSX sheet "Fuels", row 76: Diesel (100% mineral diesel), litres',
    notes: `${DESNZ_NOTE} Same per-litre value as the stationary factor.`,
  },
  {
    ...DESNZ,
    id: "IPCC_PETROL_MOBILE",
    value: 2.35372,
    unit: "kgCO2e/L",
    activityUnit: "L",
    scope: 1,
    category: "petrol_mobile",
    basis: "UK DESNZ 2026, petrol (100% mineral), per litre, vehicles",
    sourceLocator: 'XLSX sheet "Fuels", row 100: Petrol (100% mineral petrol), litres',
    notes: DESNZ_NOTE,
  },
  {
    ...DESNZ,
    id: "IPCC_LPG_STATIONARY",
    value: 2.93936,
    unit: "kgCO2e/kg",
    activityUnit: "kg",
    scope: 1,
    category: "lpg_stationary",
    basis: "UK DESNZ 2026, LPG, per kg (published as 2939.36095 kgCO2e per tonne)",
    sourceLocator: 'XLSX sheet "Fuels", row 35: LPG, tonnes (2939.36095 / 1000)',
    notes: `${DESNZ_NOTE} Per kg because Sri Lankan LPG is sold in kg cylinders.`,
  },
];

/** Minimal write seam so seeding is testable without Firestore. */
export interface FactorWriter {
  set(docId: string, data: EmissionFactor): Promise<unknown>;
}

/** Validates every factor with the shared schema, then upserts it as FACTOR_ID@version. Rerunnable. */
export async function seedFactors(writer: FactorWriter, factors: EmissionFactor[] = SEED_FACTORS): Promise<number> {
  const valid = factors.map((f) => EmissionFactorSchema.parse(f));
  for (const f of valid) await writer.set(factorDocId(f), f);
  return valid.length;
}
