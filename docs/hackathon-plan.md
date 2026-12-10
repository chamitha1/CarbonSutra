# CarbonSutra: hackathon brief and plan

Single source of context for both developers until the foundation commit, the spec issue and the ticket issues exist. After that, the GitHub issues are the source of truth for work; this file stays as the brief.

## Situation

- Team: 2 developers on separate machines. Person A = product/UI. Person B = AI/data/engine.
- Deadline: working end-to-end prototype submitted Thu 10 Dec 2026 by 23:59 Sri Lanka time (UTC+5:30). Feature freeze 17:00. 19:00–23:00 is video, README, submission.
- Competition: AI Kasthiram (DevFest Sri Lanka 2026), Sustainability track.
  - Mandatory: working end-to-end prototype, ~3-min demo video, public GitHub repo, Google AI products meaningfully integrated AND WORKING, clear explanation of what the AI does vs normal code. The README must list every AI tool used to build the project (including Claude Code).
  - Judging: impact 25%, Google AI + technical depth 25%, originality 20%, working prototype 15%, presentation 10%, responsible AI 5%.
- Issue tracker: GitHub Issues (see `docs/agents/issue-tracker.md`).

## Git rules (every commit and PR)

1. **No AI attribution in git history.** Never add `Co-Authored-By: Claude ...`, `Generated with Claude Code`, or any similar trailer/footer to commit messages or PR descriptions. Enforced three ways in the foundation commit:
   - `.claude/settings.json` (committed): `{ "attribution": { "commit": "", "pr": "" } }`
   - `CLAUDE.md` rule: "Never add Co-Authored-By or 'Generated with Claude Code' lines to commits or PRs."
   - `.githooks/commit-msg` deletes any line matching `Co-Authored-By:.*(Claude|anthropic)` or `Generated with \[?Claude Code`. Each developer runs `git config core.hooksPath .githooks` once.
   AI tool use is still disclosed in the README, as the competition requires.
2. Conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `docs:`), small commits, push often.
3. Branch per issue (`feat/<issue-number>-<slug>`), short-lived, PR into `main`, rebase on `main` before merging. `main` must always build and deploy.

## Product

Document-first carbon accounting for Sri Lankan companies. Users upload photos/PDFs of CEB/LECO electricity bills, diesel/petrol receipts and LPG invoices (Sinhala, Tamil or English). Gemini extracts the data; a deterministic engine calculates Scope 1 and 2 emissions with cited Sri Lankan factors; output is an audit-ready ledger, dashboard, report and buyer share link. Every number links to its source document and factor version.

**Hard rule: the AI never calculates emissions.** Gemini reads, classifies and drafts. Pure TypeScript computes tCO2e from quantity × factor (with explicit unit handling) and stores factor ID + version per row.

## Compliance context (Sri Lanka)

- **SLFRS S1/S2** (CA Sri Lanka, IFRS S1/S2-based): mandatory for top 100 CSE Main Board companies FY2025, all Main Board FY2026, all listed FY2027, others to 2030. GHG Protocol; Scope 1 & 2 mandatory, Scope 3 where material, with Scope 3 relief for the first two reporting periods, so a Scope 1 & 2 MVP is justified. Same entity and period as the financial statements.
- **SLSSA 5000** (sustainability assurance, adopted Sep 2026): every ledger row needs an evidence link, confirmer and timestamp; exportable audit trail.
- Later exports, NOT today: Sri Lanka Climate Fund ISO 14064-1 verification, CBSL Banking Act Direction No. 05 of 2022 + Green Finance Taxonomy, EU CSRD/VSME supplier format. CBAM: out of scope.
- **PDPA** No. 9 of 2022 (amended by No. 22 of 2025), core obligations from 1 Jan 2027: minimise stored fields, mask account numbers after extraction, keep original images out of the public repo, design for retention limits.
- The Gemini API free tier may use submitted content to improve Google products, so use **sample documents only** (masked or synthetic, never personal bills).
- **Emission factors:**
  - Scope 2 grid: SLSEA Energy Balance average factor (0.4242 tCO2/MWh for 2023 per a secondary source; **confirm in the SLSEA PDF**). NOT the combined-margin factor.
  - Scope 1 diesel/petrol/LPG: IPCC 2006 Vol. 2 defaults, with tables cited.
  - Factor records store value, unit, basis, year, source URL, GWP set, version. Never hardcode unsourced numbers.

## Stack

Next.js (App Router) + TypeScript; Tailwind + shadcn/ui; Recharts; Firebase Auth (Google) and Cloud Firestore on the Spark plan; private Vercel Blob for source documents; Google Gen AI SDK for JS (`@google/genai`), server-side only, structured output with Zod; Agent Development Kit for TypeScript (`@google/adk`) `LlmAgent` with read-only typed tools inside the Next.js server; Vitest; Vercel Hobby hosting (see `docs/adr/0002-vercel-hobby-and-spark.md`). Report PDF = print stylesheet. No Vertex AI, BigQuery, Earth Engine or Firebase AI Logic today.

Changes to the stack:

1. No Blaze plan: hosting is Vercel Hobby, data stays on Firebase Spark, documents go to private Vercel Blob (ADR 0002). Check the Hobby function `maxDuration` before the Gemini and agent routes (B-tickets).
2. Send PDFs to Gemini directly as inline data. No PDF library needed.
3. Put `@google/adk` and `firebase-admin` in `serverExternalPackages` in the Next.js config. Bundling is the likeliest ADK failure.
4. Model `gemini-3.8-flash` is unverified: confirm the string in AI Studio and read it from the `GEMINI_MODEL` setting, not from code.

## Google AI features (all must work)

- **G1 Extraction:** image/PDF → `{docType, supplier, periodStart, periodEnd, quantity, unit, amountLkr, language, per-field confidence}`; low confidence → review queue. Test: 15–20 real sample docs, report field accuracy.
- **G2 Classification:** line items → factor ID from a fixed enum + reason. Test: 100% valid enum outputs.
- **G3 Narrative:** report paragraph from computed totals only; an automated check rejects any number not in the totals.
- **G4 ADK questionnaire agent:** answers a pasted buyer questionnaire via tools `getTotals`, `getSiteBreakdown`, `getMethodology`, `listFactorSources`, `listMissingData`; says "needs data" instead of guessing. Test: 10+ of 15 answered, zero invented figures.
- Fallbacks: manual entry (G1/G2), totals-only report (G3), cached extraction results for the demo.
- Out of scope: Scope 3, multi-tenancy, Sinhala/Tamil UI, Gmail/Drive ingestion, forecasting.

## Skills flow

Skipped today: `/wayfinder`, `/grill-with-docs` (the brief is the finished interview; the foundation writes `GLOSSARY.md` and an ADR directly), `/prototype`, `/implement-spec` (it conflicts with two machines and one branch per issue), `/triage` (tickets from `/to-tickets` are already agent-ready), `/wizard`, `setup-pre-commit` (use `.githooks`), `/retro`.

### Phase 0: one unbroken Claude session on Person B's machine

| Step | Skill | Produces | Time limit |
|---|---|---|---|
| 0 | `/research` in the background at 03:10 | `docs/research/adk-genai.md` (ADK TS `LlmAgent` + tools, Next.js compatibility, `@google/genai` structured output, current model IDs) and `docs/research/factors.md` (SLSEA + IPCC values with page/table refs) | Background. A human checks every factor against the source PDF. |
| 1 | Plain prompt: this file + the foundation list below | Foundation commit on `main` | 60 min |
| 2 | `/to-spec` | Spec issue on GitHub. Answer its seam check with the seam list below. | 10 min |
| 3 | `/to-tickets` | The issues below with native blocking links, `ready-for-agent` plus `person-a`/`person-b` labels. Tell it the split is by layer on purpose, made testable by the stub contracts. Approve in one round. | 15 min |

Don't clear between steps 1–3: the tickets should reference the real contracts.

### After Phase 0: per ticket, `/clear` between tickets

| Ticket type | How |
|---|---|
| B: engine, validation, guards | `/implement #N` (drives `/tdd`, typecheck, tests, commit, `/code-review`) |
| B: Gemini / ADK wiring | `/implement #N`; tests only on the parsing/validation function with recorded Gemini responses. Real-model quality goes in the evaluation script. |
| B3 ADK test | Plain prompt, 45 min limit |
| A: UI tickets | Plain prompt "implement #N per its acceptance criteria", then typecheck, lint, check in the browser. No `/tdd`, no `/code-review`. |
| Every PR | `/pr` writes the body. Keep Evidence to one screenshot or test output. No attribution. |

## Foundation commit (Person B, ≤ 60 min, pushed to `main`)

```
.claude/settings.json        {"attribution":{"commit":"","pr":""}}
.githooks/commit-msg         sed -i -E '/Co-Authored-By:.*(Claude|anthropic)/Id; /Generated with \[?Claude Code/Id' "$1"
.githooks/pre-push           npm run typecheck && npm test
CLAUDE.md                    keep the Agent skills block; add: hard rule (AI never calculates), ownership map,
                             git rules, no-attribution rule, pointer to GLOSSARY.md and this file
GLOSSARY.md                  SourceDocument, Extraction, Activity, EmissionFactor (+version), Ledger row,
                             Confirmer, ShareLink, AuditEvent, Scope, Category, Period
docs/adr/0001-ai-never-calculates.md
README.md                    setup (incl. git config core.hooksPath .githooks), Architecture,
                             What the AI does vs normal code, Evaluation, Factor sources, Privacy (PDPA),
                             AI tools used (Claude Code, Gemini, AI Studio, ...)
.env.example                 GEMINI_API_KEY, GEMINI_MODEL, NEXT_PUBLIC_FIREBASE_*, FIREBASE_SERVICE_ACCOUNT_KEY, BLOB_READ_WRITE_TOKEN
Vercel project settings      env vars (GEMINI_MODEL, GEMINI_API_KEY, Firebase, Blob); no config file in the repo
firebase.json, firestore.rules   (signed-in user reads/writes only their company's data)
src/lib/storage/             DocumentStore contract, upload limits, documentKey (provider behind it)
src/types/domain.ts          Company, Site, SourceDocument, Extraction, Activity, EmissionFactor,
                             ShareLink, AuditEvent, Category, Scope, Unit, FactorId (enum)
src/types/ai.ts              Zod: G1ExtractionSchema (per-field {value, confidence}), G2ClassificationSchema
                             (factorId enum + reason), G3NarrativeSchema, G4AnswerSchema
                             ({answer | "needs_data", toolCitations[]})
src/types/api.ts             request/response types for every route
src/lib/db/collections.ts    collection names + converters (client + admin)
src/lib/fixtures/*.ts        fixtures built to the Zod schemas (one test proves they parse)
src/app/api/{extract,classify,narrative,agent,ledger}/route.ts, report/[period]/route.ts -> typed stubs returning fixtures
src/app/api/share/route.ts   stub, owned by Person A (exception, recorded in CLAUDE.md)
src/app/(ui)/page.tsx        "hello" page proving the deploy pipeline
src/lib/agent/tools.ts       5 tool signatures as plain TS functions (shared by ADK and fallback runners)
Next.js App Router + TS, Tailwind, shadcn/ui init, ESLint/Prettier, Vitest + 1 smoke test, package-lock.json
```

Keeping it to an hour: Person B never touches the Firebase console (Person A does it in parallel); the only test is "fixtures parse against their schemas"; types come straight from this brief and change later through small PRs.

### Folder ownership

- Person A: `src/app/(ui)/**`, `src/components/**`, `src/app/api/share/**`.
- Person B: `src/lib/ai/**`, `src/lib/engine/**`, `src/lib/agent/**`, `src/app/api/**` (except `share`).
- Shared (`src/types/**`, `src/lib/db/**`): small dedicated PRs only, announced in chat; the other person rebases straight after.

## Issues

### Person B

| ID | Title | Blocked by | Acceptance criteria |
|---|---|---|---|
| B1 | Seed emission factors with citations | Foundation | Grid (SLSEA average, checked against the PDF, page cited), diesel, petrol, LPG. Each record: value, unit, basis, year, source URL, GWP set, version. No value without a citation. |
| B2 | Calculation engine (TDD) | Foundation | Unit normalisation; tCO2e from quantity × factor; rejects unit mismatch; returns factor ID + version; hand-worked test values. |
| B3 | ADK agent test (45 min) | Foundation, Gemini secret set | `LlmAgent` with `getTotals` over fixtures answers through `/api/agent` on the deployed URL. Go/no-go written in the issue. |
| B4 | G1 live extraction | Foundation | Image/PDF to Gemini with structured output, checked with Zod. Invalid output returns an error and goes to review. Low-confidence fields flagged. Account numbers masked before saving. Results cached by file hash. |
| B5 | G2 classification + extraction-to-activity pipeline | B1, B2, B4 | Output always an allowed factor ID (Zod). Activity rows saved with engine-computed numbers, factor ID, version, source document. AuditEvent written. |
| B6 | Real `/api/ledger` and `/api/report/[period]` | B5 | Totals by scope, site, category from Firestore. |
| B7 | G3 narrative + number check (TDD on the check) | Foundation | Prompt gets totals only. Check rejects any number not in the totals, tolerating formats ("1,234.5" vs "1234.5"). Retry once, then totals-only report. |
| B8 | G4 questionnaire agent, full | B3, B6, B7 | All 5 read-only tools. "Needs data" instead of guessing. Reuses the B7 number check so no figures are invented. |
| B9 | Evaluation run + README technical sections | B4, B5, B8 | Script reports G1 field accuracy vs a ground-truth CSV; G2 100% valid IDs; G4 scored on 15 questions. Only results committed, never images. |

### Person A

| ID | Title | Blocked by | Acceptance criteria |
|---|---|---|---|
| A0 | Console setup (not a code ticket) | None | Spark plan (no Blaze), Google sign-in with the Vercel domain added to authorized domains, Firestore, Vercel project on `main` with a private Blob store, env vars (`GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `BLOB_READ_WRITE_TOKEN`, public Firebase values), model string confirmed, `person-a`/`person-b` labels, 15–20 masked sample documents in a private Drive folder (never the repo) + ground-truth CSV. |
| A1 | Sign-in + app shell | Foundation, A0 | Google sign-in, protected layout, sign-out. |
| A2 | Company and site setup | A1 | Company name, reporting period matching the financial year, sites. |
| A3 | Upload to private Blob + document list | A2 | Image/PDF direct to Blob with a server-issued token (resize in browser, 5 MB cap, JPEG/PNG/PDF), owner-checked streaming route, SourceDocument row, list with status, calls `/api/extract` (stub). |
| A4 | Review queue + manual entry | A3 | Low-confidence fields highlighted and editable; confirming records confirmer + timestamp; manual entry form as G1/G2 fallback. |
| A5 | Ledger table + audit CSV export | Foundation | Each row shows source document link, factor ID + version, confirmer, timestamp. CSV audit trail (SLSSA 5000). |
| A6 | Dashboard | Foundation | Scope 1 and 2 totals, by site and category, one chart. |
| A7 | Report page + print stylesheet | Foundation | Narrative, totals, methodology, factor sources; prints cleanly to PDF. |
| A8 | Share link | A7 | Unguessable token, public read-only report, revoke. |
| A9 | Questionnaire UI | Foundation | Paste questions; answers show "needs data" badges and tool citations. |
| A10 | Switch to real endpoints, 3 real documents on the deployed URL (joint) | A3, A4, A5, B5, B6 | The 13:00 checkpoint. |
| A11 | Demo data, cached extractions, video script | A10 | |

## Test-driven development

Seams (confirm these when `/to-spec` asks):

1. Engine: `calculate(activity, factor) → {tCO2e, factorId, factorVersion}` and `normalise(quantity, unit)`.
2. Factor selection: `selectFactor(id, date, factors)` (one version today; test that the version is recorded).
3. Gemini output parsing: `parseExtraction(raw) → ok | needsReview | invalid`, including masking. Same pattern for G2 and G4.
4. G3 number check: `checkNumbers(text, allowedNumbers) → ok | violations`. G4 reuses it.
5. Agent tools: pure functions over a ledger snapshot.

Units: "quantity × factor ÷ 1000" only holds for kWh × tCO2/MWh or litres × kgCO2e/L. Store the factor unit and test each combination. Expected values come from worked examples, never from the code's own formula: 1,000 kWh × 0.4242 tCO2/MWh = 0.4242 t.

No TDD for: UI, Firebase wiring, prompts (covered by the B9 evaluation), the B3 ADK test.

## Timeline (Sri Lanka time)

| Time | Person A | Person B |
|---|---|---|
| 03:00–03:10 | Read this file | Read this file |
| 03:10–04:15 | A0 console setup, sample docs, ground truth | Foundation session; `/research` in background |
| 04:15–04:45 | Check the first Vercel deployment of the hello page | `/to-spec`, `/to-tickets`, publish issues |
| **04:45** | **Checkpoint: hello page deployed, issues live** | |
| 04:45–06:30 | A1, A2 | B2 (TDD); check B1 values against the PDFs |
| 06:30–07:15 | A3 | B3 ADK test (45 min, deployed) |
| 07:15–09:30 | A3 finished, A4 | B1 commit, B4 |
| 09:30–11:00 | A5 | B5 |
| **11:00** | **ADK go/no-go** | Decided GO (see the B3 result comment on #11: ADK runs on Vercel with `serverExternalPackages`; use `gemini-3.5-flash-lite`). |
| 11:00–13:00 | A6, then A10 | B6, then A10 |
| **13:00** | **Checkpoint: end-to-end on the deployed URL with 3 real docs. If missed, cut before starting anything new.** | |
| 13:00–15:00 | A7, A8 | B7, B8 |
| 15:00–17:00 | A9, A11 | B9 evaluation, fixes |
| **17:00** | **Feature freeze: fixes only** | |
| 17:00–19:00 | Fixes, record demo footage | Fixes, README technical sections |
| 19:00–23:00 | Edit video | README, AI-vs-code, AI tools list; check public repo for sample images and secrets |
| **23:00** | **Submit; last hour is buffer** | |

Merging: each ticket goes in through its own PR as soon as it's green.

## Risks and cut order

Hidden time sinks:

- **Scope 1 factors:** IPCC defaults are per TJ. Per-litre factors need NCV values and fuel densities, and densities need their own citation. Decide the derivation by 06:00, or cite a source that publishes per-litre factors.
- **Sample documents:** collecting 15–20 real-format documents and writing ground truth takes hours.
- **ADK bundling in Next.js:** hence the 06:30 test and the 11:00 decision. Fallback: Gemini function calling via `@google/genai` over the same `tools.ts` functions (~30 min).

Cut in this order:

1. Pro-rata month split (assign activities to a period by end date).
2. Factor-version selection by date (one version per factor; keep the field).
3. Share-link revoke/expiry.
4. Dashboard down to one chart, scope only.
5. Evaluation set 20 → 10 docs (keep at least one Sinhala and one Tamil).
6. ADK → plain function calling (decided at 11:00).
7. G3 narrative → totals-only report.

Never cut: the engine with factor citations on every row, G1 on real documents, ledger rows linked to source documents, the deployed URL, the README's AI-vs-code section.

## Onboarding (Person A)

1. Accept the repo invite; clone.
2. Install the GitHub CLI and run `gh auth login`.
3. Install the mattpocock skills plugin in Claude Code (needed for `/implement`, `/tdd`, `/pr`).
4. After the foundation lands: `git config core.hooksPath .githooks`, `npm ci`, copy `.env.example` to `.env.local`.
