# Evaluation results

Model: gemini-3.5-flash-lite · run 2026-12-10

## G1: field accuracy over 12 documents

| Field | Accuracy |
|---|---|
| docType | 100.0% (12/12) |
| supplier | 100.0% (12/12) |
| accountNumber | 100.0% (12/12) |
| periodStart | 100.0% (12/12) |
| periodEnd | 100.0% (12/12) |
| quantity | 100.0% (12/12) |
| unit | 100.0% (12/12) |
| amountLkr | 100.0% (12/12) |
| language | 100.0% (12/12) |
| **all fields** | **100.0% (108/108)** |

## G2: factor suggestion

- Valid enum rate: 100.0% (12/12), target 100%
- Agrees with the labelled factor: 90.0% (9/10)

## G4: questionnaire agent over 15 questions (15 answers returned)

| | Answered | Invented figures |
|---|---|---|
| Model reply, before the guard | 11 | 0 |
| Shown to the buyer | 11 (needs data: 4) | 0 |

Target: 10 or more answered and zero invented figures.

