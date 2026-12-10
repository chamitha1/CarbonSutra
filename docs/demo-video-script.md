# Demo video script (3:00) and demo runbook

Audience: AI Kasthiram judges (Sustainability track). Every figure below is from the repo: `eval/results.md`, `src/lib/engine/factors.ts`, and the seeded demo company. Say "synthetic sample documents" on screen: the evaluation set is not real bills.

## Before recording (once)

1. `npm run seed:factors` (the ledger refuses a row whose factor version is not in Firestore).
2. Sign in once on https://carbon-sutra.vercel.app with the demo Google account, then copy its uid from Firebase console, Authentication.
3. `npm run seed:demo -- --uid <uid>`: Ceylon Demo Textiles, 3 sites, 42 confirmed activities, financial year 2025-04-01 to 2026-03-31, 72.602 tCO2e (Scope 2 61.085, Scope 1 11.517).
4. `npm run warm:cache` (reads `eval/docs`, or pass a folder outside the repo): pre-extracts the files you will upload, so extraction returns from the cache instantly. Upload the same files: the key is the file hash.
5. Check in the browser: `/settings` period is 2025-04-01 to 2026-03-31 (a bill dated outside it is saved but hidden, and the review form warns about it), `/api/health` says `authDisabled: false`, and the dashboard shows 72.6 t.
6. Do one dry run of the upload. Fallback if the deployed app misbehaves mid-take: manual entry, and the totals-only report.

Never put a real bill, receipt or account number on screen or in the repo.

## Script

| Time | On screen | Say |
|---|---|---|
| 0:00 to 0:20 **Problem** | Title card, then a photo of a synthetic CEB bill (Sinhala) | "Sri Lankan exporters are asked for Scope 1 and 2 numbers by their buyers, and the data is in paper bills, in Sinhala, Tamil and English. A spreadsheet does not give an auditor a trail. CarbonSutra starts from the document." |
| 0:20 to 0:50 **AI versus code** | The README table, "What the AI does vs. what normal code does" | "Gemini reads the document, suggests a factor and drafts text. It never calculates. A deterministic engine multiplies the confirmed quantity by a cited, versioned factor, so every number traces to a document and a source. Every Gemini answer is checked with a schema, and a failed check means a person reviews it, never that it is accepted." |
| 0:50 to 1:50 **End-to-end flow** | `/documents`: upload a bill. `/review`: fields beside the original, low-confidence field highlighted, factor suggestion. Confirm. `/ledger` row: source link, factor id and version, confirmer, time. | "Upload a bill. Extraction is instant here because I pre-extracted it, and the cache holds masked fields only. Low-confidence fields are highlighted for me to check. Gemini suggests the grid factor; I confirm. The engine computes the tonnes, and the row records the factor version and links to the original. Export the audit CSV for the assurance provider." |
| 1:50 to 2:15 **Dashboard and report** | `/` dashboard: scope totals, by site, by category. `/report`: narrative, methodology, factor sources, print preview. Share link. | "72.6 tonnes for the year: 61.1 from grid electricity, 11.5 from fuel and LPG. The report paragraph is drafted by Gemini from these totals only, and an automatic check rejects any number that is not in them. A read-only share link goes to the buyer." |
| 2:15 to 2:40 **Questionnaire agent** | `/questionnaire`: paste 3 to 4 buyer questions, including one unanswerable (Scope 3). Show citations and a "needs data" badge. | "Paste the buyer's questionnaire. An ADK agent answers using read-only tools over the ledger, and cites the tool it called. For what the ledger cannot support, such as Scope 3, it says needs data instead of guessing." |
| 2:40 to 3:00 **Evaluation** | `eval/results.md` table | "We measured it on 12 synthetic bills in three languages: 100% of 108 fields read correctly, 100% valid factor ids, and 11 of 15 questionnaire questions answered with zero invented figures, the other four marked needs data. Synthetic documents are easier than real photographs, so this is an upper bound. CarbonSutra: every number traced to its source." |

## Cut order if the take runs long

Drop the share link, then the print preview, then the second questionnaire question. Never cut the AI versus code split or the ledger row showing the factor version.
