/**
 * Fixtures returned by the API stubs until Person B replaces them with real logic.
 * Every fixture is parsed against its Zod schema in fixtures.test.ts.
 *
 * FACTOR VALUES HERE ARE PLACEHOLDERS, NOT CITED FACTORS. Real, cited factors arrive in
 * ticket B1. tCO2e values below were worked by hand from these placeholders:
 *   1,250 kWh = 1.25 MWh × 0.4242 tCO2/MWh = 0.53025 t
 *   200 L × 2.7 kgCO2e/L ÷ 1000            = 0.54 t
 *   37.5 kg × 3.0 kgCO2e/kg ÷ 1000         = 0.1125 t
 */
import type {
  Activity,
  AuditEvent,
  Company,
  EmissionFactor,
  Period,
  Site,
  SourceDocument,
} from "@/types/domain";
import type { G2Classification, G4Answer } from "@/types/ai";
import type { Extraction, LedgerRow, NarrativeResponse, ReportData } from "@/types/api";

export const DEMO_UID = "demo-user";
const T = "2026-12-10T03:00:00.000+05:30";

export const fixturePeriod: Period = { start: "2025-04-01", end: "2026-03-31" };
export const fixturePeriodId = "2025-04-01_2026-03-31";

export const fixtureCompany: Company = {
  id: DEMO_UID,
  name: "Ceylon Demo Textiles (Pvt) Ltd",
  ownerUid: DEMO_UID,
  reportingPeriod: fixturePeriod,
  createdAt: T,
};

export const fixtureSites: Site[] = [
  { id: "site-colombo", companyId: DEMO_UID, name: "Colombo HQ", address: "Colombo 03" },
  { id: "site-kandy", companyId: DEMO_UID, name: "Kandy Factory", address: "Kandy" },
];

const PLACEHOLDER = {
  sourceTitle: "FIXTURE PLACEHOLDER: replaced by cited factor in B1",
  sourceUrl: "https://example.invalid/fixture-placeholder",
  sourceLocator: "n/a",
};

export const fixtureFactors: EmissionFactor[] = [
  {
    id: "LK_GRID_AVG",
    version: "fixture",
    value: 0.4242, // unverified secondary-source figure; confirm in SLSEA PDF (B1)
    unit: "tCO2/MWh",
    activityUnit: "kWh",
    scope: 2,
    category: "grid_electricity",
    basis: "location-based grid average (SLSEA Energy Balance)",
    gases: ["CO2"],
    year: 2023,
    gwpSet: "n/a",
    ...PLACEHOLDER,
  },
  {
    id: "IPCC_DIESEL_STATIONARY",
    version: "fixture",
    value: 2.7,
    unit: "kgCO2e/L",
    activityUnit: "L",
    scope: 1,
    category: "diesel_stationary",
    basis: "IPCC 2006 default, tier 1",
    gases: ["CO2", "CH4", "N2O"],
    year: 2006,
    gwpSet: "AR5",
    ...PLACEHOLDER,
  },
  {
    id: "IPCC_LPG_STATIONARY",
    version: "fixture",
    value: 3.0,
    unit: "kgCO2e/kg",
    activityUnit: "kg",
    scope: 1,
    category: "lpg_stationary",
    basis: "IPCC 2006 default, tier 1",
    gases: ["CO2", "CH4", "N2O"],
    year: 2006,
    gwpSet: "AR5",
    ...PLACEHOLDER,
  },
];

export const fixtureDocuments: SourceDocument[] = [
  {
    id: "doc-ceb-apr",
    companyId: DEMO_UID,
    siteId: "site-colombo",
    storagePath: `companies/${DEMO_UID}/documents/doc-ceb-apr/ceb-apr-2025.jpg`,
    fileName: "ceb-apr-2025.jpg",
    mimeType: "image/jpeg",
    sha256: "fixture-sha-1",
    status: "confirmed",
    uploadedBy: DEMO_UID,
    uploadedAt: T,
  },
  {
    id: "doc-diesel-apr",
    companyId: DEMO_UID,
    siteId: "site-kandy",
    storagePath: `companies/${DEMO_UID}/documents/doc-diesel-apr/diesel-receipt.pdf`,
    fileName: "diesel-receipt.pdf",
    mimeType: "application/pdf",
    sha256: "fixture-sha-2",
    status: "confirmed",
    uploadedBy: DEMO_UID,
    uploadedAt: T,
  },
  {
    id: "doc-lpg-apr",
    companyId: DEMO_UID,
    siteId: "site-colombo",
    storagePath: `companies/${DEMO_UID}/documents/doc-lpg-apr/litro-invoice-ta.jpg`,
    fileName: "litro-invoice-ta.jpg",
    mimeType: "image/jpeg",
    sha256: "fixture-sha-3",
    status: "confirmed",
    uploadedBy: DEMO_UID,
    uploadedAt: T,
  },
  {
    id: "doc-petrol-si",
    companyId: DEMO_UID,
    siteId: "site-kandy",
    storagePath: `companies/${DEMO_UID}/documents/doc-petrol-si/petrol-receipt-si.jpg`,
    fileName: "petrol-receipt-si.jpg",
    mimeType: "image/jpeg",
    sha256: "fixture-sha-4",
    status: "needs_review",
    uploadedBy: DEMO_UID,
    uploadedAt: T,
  },
];

export const fixtureExtractions: Extraction[] = [
  {
    id: "ext-ceb-apr",
    companyId: DEMO_UID,
    sourceDocumentId: "doc-ceb-apr",
    model: "fixture",
    fields: {
      docType: { value: "electricity_bill", confidence: 0.98 },
      supplier: { value: "CEB", confidence: 0.97 },
      accountNumber: { value: "******4821", confidence: 0.95 },
      periodStart: { value: "2025-04-01", confidence: 0.93 },
      periodEnd: { value: "2025-04-30", confidence: 0.93 },
      quantity: { value: 1250, confidence: 0.96 },
      unit: { value: "kWh", confidence: 0.99 },
      amountLkr: { value: 68750, confidence: 0.94 },
      language: { value: "en", confidence: 0.99 },
    },
    needsReview: false,
    lowConfidenceFields: [],
    cached: false,
    createdAt: T,
  },
  {
    id: "ext-petrol-si",
    companyId: DEMO_UID,
    sourceDocumentId: "doc-petrol-si",
    model: "fixture",
    fields: {
      docType: { value: "fuel_receipt", confidence: 0.91 },
      supplier: { value: "Ceypetco", confidence: 0.72 },
      accountNumber: { value: null, confidence: 0.9 },
      periodStart: { value: "2025-04-18", confidence: 0.85 },
      periodEnd: { value: "2025-04-18", confidence: 0.85 },
      quantity: { value: 40, confidence: 0.61 },
      unit: { value: "L", confidence: 0.88 },
      amountLkr: { value: 12280, confidence: 0.83 },
      language: { value: "si", confidence: 0.97 },
    },
    needsReview: true,
    lowConfidenceFields: ["supplier", "quantity"],
    cached: false,
    createdAt: T,
  },
];

export const fixtureClassification: G2Classification = {
  factorId: "LK_GRID_AVG",
  reason: "CEB electricity bill: grid electricity consumption in kWh.",
};

export const fixtureActivities: Activity[] = [
  {
    id: "act-ceb-apr",
    companyId: DEMO_UID,
    siteId: "site-colombo",
    sourceDocumentId: "doc-ceb-apr",
    extractionId: "ext-ceb-apr",
    category: "grid_electricity",
    scope: 2,
    periodStart: "2025-04-01",
    periodEnd: "2025-04-30",
    quantity: 1250,
    unit: "kWh",
    amountLkr: 68750,
    factorId: "LK_GRID_AVG",
    factorVersion: "fixture",
    tCO2e: 0.53025,
    classificationReason: "CEB electricity bill: grid electricity consumption in kWh.",
    entryMethod: "ai",
    confirmedBy: DEMO_UID,
    confirmedAt: T,
    createdAt: T,
  },
  {
    id: "act-diesel-apr",
    companyId: DEMO_UID,
    siteId: "site-kandy",
    sourceDocumentId: "doc-diesel-apr",
    extractionId: null,
    category: "diesel_stationary",
    scope: 1,
    periodStart: "2025-04-12",
    periodEnd: "2025-04-12",
    quantity: 200,
    unit: "L",
    amountLkr: 63000,
    factorId: "IPCC_DIESEL_STATIONARY",
    factorVersion: "fixture",
    tCO2e: 0.54,
    classificationReason: "Diesel purchased for the factory standby generator.",
    entryMethod: "manual",
    confirmedBy: DEMO_UID,
    confirmedAt: T,
    createdAt: T,
  },
  {
    id: "act-lpg-apr",
    companyId: DEMO_UID,
    siteId: "site-colombo",
    sourceDocumentId: "doc-lpg-apr",
    extractionId: null,
    category: "lpg_stationary",
    scope: 1,
    periodStart: "2025-04-20",
    periodEnd: "2025-04-20",
    quantity: 37.5,
    unit: "kg",
    amountLkr: 14250,
    factorId: "IPCC_LPG_STATIONARY",
    factorVersion: "fixture",
    tCO2e: 0.1125,
    classificationReason: "Litro LPG cylinders (37.5 kg) for the staff canteen.",
    entryMethod: "ai",
    confirmedBy: DEMO_UID,
    confirmedAt: T,
    createdAt: T,
  },
];

export const fixtureLedgerRows: LedgerRow[] = fixtureActivities.map((a) => {
  const factor = fixtureFactors.find((f) => f.id === a.factorId)!;
  return {
    ...a,
    siteName: fixtureSites.find((s) => s.id === a.siteId)!.name,
    sourceFileName: fixtureDocuments.find((d) => d.id === a.sourceDocumentId)?.fileName ?? null,
    factorSourceTitle: factor.sourceTitle,
    factorSourceUrl: factor.sourceUrl,
  };
});

export const fixtureReport: ReportData = {
  company: { id: fixtureCompany.id, name: fixtureCompany.name },
  period: fixturePeriod,
  totals: { scope1: 0.6525, scope2: 0.53025, total: 1.18275 },
  bySite: [
    { siteId: "site-colombo", siteName: "Colombo HQ", scope1: 0.1125, scope2: 0.53025, total: 0.64275 },
    { siteId: "site-kandy", siteName: "Kandy Factory", scope1: 0.54, scope2: 0, total: 0.54 },
  ],
  byCategory: [
    { category: "grid_electricity", scope: 2, quantity: 1250, unit: "kWh", tCO2e: 0.53025 },
    { category: "diesel_stationary", scope: 1, quantity: 200, unit: "L", tCO2e: 0.54 },
    { category: "lpg_stationary", scope: 1, quantity: 37.5, unit: "kg", tCO2e: 0.1125 },
  ],
  factorsUsed: fixtureFactors,
  methodology:
    "GHG Protocol Corporate Standard, operational control. Scope 2 is location-based using the " +
    "Sri Lanka grid average factor; Scope 1 uses IPCC 2006 tier 1 defaults. Emissions are " +
    "computed deterministically as activity quantity × emission factor; AI is used only to read " +
    "documents, suggest a factor category and draft text.",
  missingData: ["Kandy Factory: no electricity bills uploaded for the period."],
  activityCount: 3,
  generatedAt: T,
};

export const fixtureNarrative: NarrativeResponse = {
  paragraph:
    "For the reporting period 1 April 2025 to 31 March 2026, Ceylon Demo Textiles recorded total " +
    "Scope 1 and 2 emissions of 1.18275 tCO2e: 0.6525 tCO2e from direct fuel use (Scope 1) and " +
    "0.53025 tCO2e from purchased grid electricity (Scope 2).",
  source: "gemini",
  totals: fixtureReport.totals,
};

export const fixtureAgentAnswer: G4Answer = {
  answers: [
    {
      question: "What were your total Scope 1 and Scope 2 emissions last financial year?",
      status: "answered",
      answer: "Scope 1: 0.6525 tCO2e; Scope 2: 0.53025 tCO2e; total 1.18275 tCO2e.",
      toolCitations: ["getTotals"],
    },
    {
      question: "Which emission factor do you use for electricity?",
      status: "answered",
      answer: "The Sri Lanka grid average factor (location-based).",
      toolCitations: ["listFactorSources", "getMethodology"],
    },
    {
      question: "What share of your electricity comes from renewable sources?",
      status: "needs_data",
      answer: "We do not yet hold data on renewable electricity procurement.",
      toolCitations: ["listMissingData"],
      missing: "Renewable energy certificates or on-site solar generation records.",
    },
  ],
};

export const fixtureAuditEvents: AuditEvent[] = [
  {
    id: "evt-1",
    companyId: DEMO_UID,
    actorUid: DEMO_UID,
    action: "activity.confirmed",
    entityType: "activity",
    entityId: "act-ceb-apr",
    at: T,
    details: { extractionId: "ext-ceb-apr" },
  },
];
