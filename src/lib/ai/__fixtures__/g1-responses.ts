/**
 * Synthetic G1 responses in the exact shape Gemini returns (account numbers are fake).
 * Replace with sanitised recordings of real runs once a masked sample set exists; never
 * commit real bills (PDPA). See docs/hackathon-plan.md B4.
 */
export const cebBill = {
  docType: { value: "electricity_bill", confidence: 0.98 },
  supplier: { value: "CEB", confidence: 0.97 },
  accountNumber: { value: "01234564821", confidence: 0.95 },
  periodStart: { value: "2025-04-01", confidence: 0.93 },
  periodEnd: { value: "2025-04-30", confidence: 0.93 },
  quantity: { value: 1250, confidence: 0.96 },
  unit: { value: "kWh", confidence: 0.99 },
  amountLkr: { value: 68750, confidence: 0.94 },
  language: { value: "en", confidence: 0.99 },
};

export const lowConfidencePetrol = {
  docType: { value: "fuel_receipt", confidence: 0.91 },
  supplier: { value: "Ceypetco", confidence: 0.72 },
  accountNumber: { value: null, confidence: 0.9 },
  periodStart: { value: "2025-04-18", confidence: 0.85 },
  periodEnd: { value: "2025-04-18", confidence: 0.85 },
  quantity: { value: 40, confidence: 0.61 },
  unit: { value: "L", confidence: 0.88 },
  amountLkr: { value: 12280, confidence: 0.83 },
  language: { value: "si", confidence: 0.97 },
};

export const nullAccount = {
  ...cebBill,
  accountNumber: { value: null, confidence: 0.9 },
};
