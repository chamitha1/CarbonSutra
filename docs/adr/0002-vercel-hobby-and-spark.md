# 2. Vercel Hobby for hosting, Firebase Spark for data, Vercel Blob for source documents

Date: 2026-12-10 · Status: accepted

## Context

The plan hosted the app on Firebase App Hosting with Cloud Storage for Firebase. App Hosting requires the pay-as-you-go Blaze plan (a prepayment to start), and Cloud Storage for Firebase has also required Blaze since 2026-02-03: Spark projects get 402/403 on every bucket ([Firebase FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)). We want no card and no prepayment.

## Decision

- Host the Next.js app on **Vercel Hobby**, deploying `main` through the Git integration.
- Keep **Firebase Auth (Google)** and **Cloud Firestore** on the Spark plan.
- Keep source documents in a **private Vercel Blob** store. `SourceDocument.storagePath` is a pathname, never a URL. Only our server reads files: for Gemini extraction, and by streaming to a signed-in owner of that company after an ownership check.
- Browsers upload straight to Blob with a token our server issues after a sign-in check, because Functions cap request bodies at 4.5 MB. Images are resized in the browser; uploads are capped at 5 MB and limited to JPEG, PNG and PDF.
- `firebase-admin` authenticates with the server-only `FIREBASE_SERVICE_ACCOUNT_KEY` (service-account JSON, raw or base64), because Vercel injects no Firebase config.
- The provider sits behind `src/lib/storage/`, so replacing it touches one module.

## Alternatives considered

- **Blaze plan:** simplest, but needs the prepayment.
- **Cloudflare Workers (OpenNext):** free, but `firebase-admin` (gRPC) and `@google/adk` are Node-heavy and the bundle limits are tight; it would need a rewrite of the auth and db layers.
- **Supabase Storage:** a second account and SDK for one feature.
- **Files inline in Firestore:** the 1 MiB document limit rules out many PDFs.
- **Not keeping originals:** breaks the audit trail ([ADR 0001](0001-ai-never-calculates.md): every number traces to a source document).

## Consequences

- Hobby Blob allows about 1 GB of storage and a small monthly operation count, shared across the project, and writes stop when it is exceeded. That is a known ceiling; the upload route returns a clear "storage full" error and nothing more.
- Hobby is for non-commercial use; moving to a paid plan is needed before real customers.
- The Vercel domain must be added to Firebase Auth's authorized domains or Google sign-in fails there.
- Gemini extraction and the agent run in Vercel Functions, which have a maximum duration; routes set `maxDuration` and the limit must be checked against current Hobby limits.
- Local fixture mode (`AUTH_DISABLED`) is unchanged and must never be set on Vercel.
