# CarbonSutra

Document-first Scope 1 & 2 carbon accounting for Sri Lankan companies. Upload photos or PDFs of CEB/LECO electricity bills, diesel and petrol receipts and LPG invoices, in Sinhala, Tamil or English. Gemini reads them; a deterministic engine calculates emissions with cited Sri Lankan factors; the result is an audit-ready ledger, dashboard, report and buyer share link. Every number links back to its source document and factor version.

Built for AI Kasthiram (DevFest Sri Lanka 2026), Sustainability track.

> **Live demo:** _TODO deployed URL_ · **Video:** _TODO_

## Why

_TODO (impact): SLFRS S1/S2 phase-in for CSE-listed companies, SLSSA 5000 assurance, supplier questionnaires from export buyers._

## What the AI does vs. what normal code does

| Step | Done by | How it's checked |
|---|---|---|
| Read a bill/receipt into fields (G1) | **Gemini** (structured output) | Zod schema; per-field confidence; low confidence → review queue |
| Suggest an emission factor (G2) | **Gemini**, from a fixed list | Zod enum: any other value is rejected |
| Mask account numbers, store fields | Code | |
| Confirm the activity | **A person** | Confirmer + timestamp + audit event |
| **Calculate tCO2e** | **Code only** (`src/lib/engine`) | Unit tests with hand-worked values |
| Totals, breakdowns, ledger, audit export | Code | |
| Draft the report paragraph (G3) | **Gemini**, from computed totals only | Automated check rejects any number not in the totals |
| Answer a buyer questionnaire (G4) | **Gemini agent (ADK)** with read-only tools | "Needs data" instead of guessing; same number check |

The AI never calculates emissions: see [ADR 0001](docs/adr/0001-ai-never-calculates.md).

## Architecture

_TODO diagram._ Next.js 16 (App Router, TypeScript) on Vercel Hobby; Firebase Auth (Google) and Cloud Firestore on the Spark plan; private Vercel Blob for source documents; Google Gen AI SDK (`@google/genai`) and Agent Development Kit for TypeScript (`@google/adk`), server-side only.

## Emission factors

| Factor | Value | Source |
|---|---|---|
| Sri Lanka grid electricity, location-based average (Scope 2) | 0.4242 tCO2/MWh (2023, CO2 only) | SLSEA, *Sri Lanka Energy Balance 2023*, Table 9.1, p. 97 ([PDF](https://energy.gov.lk/images/energy-balance/energy-balance-2023.pdf)). Not the combined-margin factor. |
| Diesel, stationary and mobile (Scope 1) | 2.66155 kgCO2e/L (2026, AR5) | UK DESNZ, *GHG conversion factors 2026*, full set, sheet "Fuels", row 76, 100% mineral diesel ([page](https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2026)) |
| Petrol, mobile (Scope 1) | 2.35372 kgCO2e/L (2026, AR5) | DESNZ 2026, sheet "Fuels", row 100, 100% mineral petrol |
| LPG, stationary (Scope 1) | 2.93936 kgCO2e/kg (2026, AR5) | DESNZ 2026, sheet "Fuels", row 35 (2939.36095 per tonne) |

Scope 1 uses DESNZ values as published, not an IPCC 2006 derivation: the IPCC Vol. 2 tables could not be fetched, so no citable NCV and density were ready. The `IPCC_*` factor ids are the shared enum names; each record's basis and source say what the value is. These are UK fuel properties with no Sri Lankan density or bio-blend check. Seed with `npm run seed:factors` (rerunnable; values live in `src/lib/engine/factors.ts`).

Research notes with every citation: [docs/research/factors.md](docs/research/factors.md).

## Evaluation

_TODO (ticket B9): G1 field accuracy on N sample documents; G2 valid-enum rate; G4 questions answered / invented figures._

## Responsible AI and privacy

- Sample documents only in this prototype: the Gemini API free tier may use submitted content to improve Google products.
- Original documents stay in a private Vercel Blob store, never in this repository.
- Account numbers are masked after extraction; only the fields needed for the ledger are stored (PDPA No. 9 of 2022).
- Every AI output is validated, low-confidence results go to a person, and a person confirms every ledger row.

## AI tools used to build this project

- **Claude Code** (Anthropic): planning, code generation, research and review.
- **Google AI Studio**: model selection and prompt testing.
- **Gemini API** (`gemini-3.5-flash-lite`): the product's own AI features (G1–G4).
- _TODO: add any others used._

## Setup

```bash
git clone https://github.com/chamitha1/CarbonSutra.git && cd CarbonSutra
git config core.hooksPath .githooks   # strips AI attribution trailers; runs checks before push
npm ci
cp .env.example .env.local            # AUTH_DISABLED=true serves fixtures without sign-in
npm run dev
```

Checks: `npm run check` (typecheck, lint, test). Production build: `npm run build`.

Deploy: Vercel builds `main` automatically (Hobby plan, no Firebase Blaze plan needed; see `docs/adr/0002-vercel-hobby-and-spark.md`). Set `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `BLOB_READ_WRITE_TOKEN` and the public `NEXT_PUBLIC_FIREBASE_*` values in the Vercel project settings, and add the Vercel domain to Firebase Auth authorized domains. Never set `AUTH_DISABLED` on Vercel.
