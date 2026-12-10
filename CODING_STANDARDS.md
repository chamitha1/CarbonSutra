# Coding standards

Read during review, not implementation. Mechanical rules live in lint, typecheck and CI; this file holds only judgement calls.

## Request ids are verified against each other

Every id in a request body is checked to belong to the caller's company **and** to be consistent with the other ids in the same request (extraction ↔ source document, source document ↔ site). Checking each id alone passes a request that pairs records from different owners or sites.

## Check-then-write is one transaction

A check that guards a write to the same record (a document not yet confirmed, a link not yet revoked) is repeated inside the Firestore transaction that performs the write. A read before the transaction does not stop two concurrent requests from both passing it.

## Choose the newest, then validate it

Selecting a versioned record (factor, schema) picks the newest first, then validates that one and fails loudly. Filtering out invalid versions before picking silently pins callers to an older version.

## Model text is checked in every branch

Any model-written text that reaches a user passes its Zod schema and the number check in every status or fallback branch, not only the happy path. A `needs_data` answer's wording can carry an invented figure as easily as an `answered` one. Tool results sent to Gemini are JSON objects: wrap arrays (`{ result: [...] }`).
