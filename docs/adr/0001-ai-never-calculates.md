# 1. The AI never calculates emissions

Date: 2026-12-10 · Status: accepted

## Context

CarbonSutra's output has to survive assurance under SLSSA 5000 and feed SLFRS S2 disclosures. A language model can misread a digit or produce a plausible but wrong figure, and its output isn't reproducible. Auditors need to re-perform every number from evidence.

## Decision

Gemini is limited to three jobs: **read** source documents (G1), **suggest** an emission factor from a fixed enum (G2), and **draft** text (G3 narrative, G4 questionnaire answers). It never produces an emissions figure.

- tCO2e is computed only by the deterministic TypeScript engine from the confirmed quantity and a cited, versioned emission factor. Each Activity stores `factorId` and `factorVersion`.
- Every Gemini output is validated with a Zod schema; anything invalid or low-confidence goes to a person in the review queue.
- G3 and G4 text is checked automatically: any number that isn't in the engine's results is rejected.
- A person confirms each activity; the confirmer and timestamp are stored with an audit event.

## Consequences

- Every reported number can be traced to a source document and a factor version, and recomputed.
- The fallbacks (manual entry, totals-only report) keep the product working when the AI fails.
- Gemini quality affects how much review is needed, never the correctness of a confirmed figure.
