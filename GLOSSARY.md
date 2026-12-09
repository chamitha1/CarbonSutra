# Glossary

Use these terms in code, tickets, tests and UI copy. Types live in `src/types/domain.ts`.

| Term | Meaning | Avoid |
|---|---|---|
| **Company** | The reporting entity. Same entity as its financial statements. One per user today (company id = owner uid). | organisation, tenant |
| **Site** | A physical location of the company (office, factory). Activities belong to a site. | branch, facility |
| **Period** | The reporting period, equal to the company's financial year. Written `YYYY-MM-DD_YYYY-MM-DD` as an id. | year, FY (alone) |
| **Source document** | An uploaded bill, receipt or invoice (image or PDF), kept as a stored file. The evidence for a ledger row. | file, upload, attachment |
| **Extraction** | What Gemini read from one source document (G1): fields, each with a confidence. Not yet trusted. | parse, OCR result |
| **Review queue** | Source documents whose extraction has a field below the confidence threshold, or failed validation. A person must check them. | inbox |
| **Classification** | Gemini's suggested emission factor for an extraction (G2), with a reason. Only a suggestion. | categorisation |
| **Emission factor** | A cited, versioned number converting activity quantity into emissions (e.g. tCO2/MWh). Identified by factor id + version. | coefficient, multiplier |
| **Activity** | A confirmed ledger row: quantity, unit, period, site, factor id + version, and tCO2e computed by the engine. | entry, transaction, record |
| **Ledger** | All activities for a company and period. Every row links to its source document and factor. | table, log |
| **Engine** | The deterministic TypeScript code that computes tCO2e. The only place emissions are calculated. | calculator (AI), model |
| **Confirmer** | The signed-in person who confirmed an activity; stored with a timestamp (SLSSA 5000). | approver |
| **Audit event** | An append-only record of an action (upload, edit, confirm, share). Exportable as the audit trail. | history, log entry |
| **Narrative** | Report paragraph drafted by Gemini from computed totals only (G3). Rejected if it contains a number not in the totals. | summary |
| **Questionnaire agent** | The G4 agent that answers a buyer's questionnaire using read-only tools; says "needs data" rather than guessing. | chatbot |
| **Share link** | An unguessable, revocable, read-only link to one period's report for a buyer. | public link |
| **Scope 1 / Scope 2** | GHG Protocol: direct emissions from fuel the company burns / indirect emissions from purchased electricity. Scope 3 is out of scope. | |
