# CarbonSutra

Document-first Scope 1 & 2 carbon accounting for Sri Lankan companies. Upload photos or PDFs of CEB/LECO electricity bills, diesel and petrol receipts and LPG invoices, in Sinhala, Tamil or English. Gemini reads them; a deterministic engine calculates emissions with cited Sri Lankan factors; the result is an audit-ready ledger, dashboard, report and buyer share link. Every number links back to its source document and factor version.

Built for AI Kasthiram (DevFest Sri Lanka 2026), Sustainability track.

> **Live demo:** https://carbon-sutra.vercel.app/ · **Video:** [Google Drive](https://drive.google.com/drive/folders/16jYqrpnNvBUBZYxoN4nb64slXmTOZsLR?usp=sharing)

## Why

Sri Lankan companies are increasingly asked for their carbon footprint. Export buyers send supplier sustainability questionnaires, and CSE-listed companies face phased SLFRS S1/S2 climate disclosure.

The raw data usually exists already, as paper and PDF CEB/LECO electricity bills, fuel station receipts and LPG invoices, often in Sinhala or Tamil. Turning them into Scope 1 and 2 figures today means hiring a consultant or typing numbers into a spreadsheet, picking emission factors nobody can cite, and ending up with totals an auditor or buyer cannot trace back to a source document.

This hits smaller companies and exporters hardest. They have no sustainability staff, cannot afford consultants or global carbon platforms, and those platforms are not built around Sri Lankan bills or the Sri Lankan grid emission factor. A company that cannot answer a buyer's questionnaire risks losing that buyer.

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

```mermaid
flowchart LR
  U[Browser: Next.js UI] -->|Firebase ID token| API[API routes on Vercel]
  API -->|bytes| BLOB[(Private Vercel Blob: source files)]
  API -->|G1 read, G2 suggest, G3 draft| GEM[Gemini API]
  API -->|G4 agent with 5 read-only tools| ADK[ADK LlmAgent] --> GEM
  API --> ENG[Engine: the only code that computes tCO2e]
  ENG --> FS[(Firestore: activities, factors with versions, audit events)]
  API --> FS
  FS --> REP[Report builder] --> U
  REP --> SHARE[Read-only share link]
```

Next.js 16 (App Router, TypeScript) on Vercel Hobby; Firebase Auth (Google) and Cloud Firestore on the Spark plan; private Vercel Blob for source documents; Google Gen AI SDK (`@google/genai`) and Agent Development Kit for TypeScript (`@google/adk`), server-side only.

Each route is a thin wrapper over a function in `src/lib/<area>/` whose I/O is injected, so the pipelines (extract, classify, narrative, questionnaire) are unit-tested without Firestore or Gemini. Every Gemini reply is parsed with a Zod schema (`src/types/ai.ts`) before it is stored or shown; a parse failure means "needs review".

### Where the AI stops and the code starts

1. **G1 reads, code decides.** Gemini returns fields with a confidence each. `acceptExtraction` masks the account number and sends anything below 0.8 confidence, or missing a required field, to the review queue.
2. **G2 suggests, a person confirms.** The model may only answer with a factor id from a fixed enum or `unclassifiable`. The suggestion is stored as a suggestion.
3. **The engine calculates.** On confirmation, `src/lib/engine` multiplies the confirmed quantity by a cited, versioned factor. Each Activity stores `factorId` and `factorVersion`, so a number can be traced to its document and its source.
4. **G3 and G4 only repeat computed numbers.** The paragraph and the questionnaire answers are checked: any figure that is not in the report totals, factor sources or methodology is rejected (G3 falls back to a template, G4 turns the answer into "needs data"). A G4 answer must also cite a tool the agent really called.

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

Measured with `npm run eval` (`scripts/evaluate.ts`, scoring in `src/lib/eval/score.ts`, unit-tested). It calls the same model functions the app uses, so the numbers describe the shipped prompts.

**Method**

- **G1**: every file in `eval/docs/` is read by Gemini and compared field by field with a hand-labelled `eval/ground-truth.csv` (format: `eval/ground-truth.example.csv`). Strings match case-insensitively, numbers within 0.005, and the account number on its last four characters (the app masks the rest). A blank label is not scored; `null` means the field must be absent. A file that fails to extract scores every labelled field as wrong. The set includes English, Sinhala and Tamil documents.
- **G2**: the G1 output for each file is classified. "Valid" means the raw reply parses as a factor id from the enum or `unclassifiable` (target 100%). It is also compared with the labelled `factorId`.
- **G4**: the 15 questions in `eval/g4-questions.txt` (some deliberately unanswerable, such as Scope 3 and reduction targets) are run through the ADK agent against the demo report. We count answered questions and invented figures twice: in the model's raw reply, and after the guard in `answerQuestionnaire`. Target: 10 or more answered and zero invented figures shown.

The sample documents are never committed (`eval/docs/` is git-ignored: PDPA, and the Gemini free tier may train on submitted content). `eval/ground-truth.csv` is also git-ignored because it holds account numbers; label them masked (last four characters). Only `eval/results.md`, which holds counts and percentages, is committed once the run is done.

**Results**

Run on 2026-12-10 with `gemini-3.5-flash-lite` over 12 **synthetic** documents: clean rendered bills and receipts (5 electricity, 4 fuel, 3 LPG; English, Sinhala and Tamil), each marked as a sample. They are easier than photographs of real bills, so treat the G1 figure as an upper bound. Full output: [eval/results.md](eval/results.md).

| Feature | Result | Target |
|---|---|---|
| G1 field accuracy | 100% (108/108 fields, 12 documents) | per-field report |
| G2 valid enum rate | 100% (12/12) | 100% |
| G2 agrees with the labelled factor | 90% (9/10 labelled) | n/a |
| G4 questions answered, no invented figure | 11 of 15 (4 "needs data"), 0 invented figures, before and after the guard | 10+ and 0 |

Findings from the run: G2 sees only document type, supplier, quantity and unit, so it cannot tell mobile diesel from generator diesel. Those receipts stay with the person to classify. In one G4 run the model omitted `toolCitations` on some "needs data" answers; the schema now defaults it to an empty array instead of failing the whole reply.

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
