# CarbonSutra

Document-first Scope 1 & 2 carbon accounting for Sri Lankan companies. Brief, issue list and timeline: `docs/hackathon-plan.md`. Vocabulary: `GLOSSARY.md`.

## Hard rules

- **The AI never calculates emissions.** Gemini reads documents, suggests a factor and drafts text. Only `src/lib/engine/` computes tCO2e, and every Activity stores `factorId` + `factorVersion`. See `docs/adr/0001-ai-never-calculates.md`.
- **Every Gemini response is parsed with its Zod schema** in `src/types/ai.ts` before it is stored or shown. A parse failure means "needs review", never "accept".
- **No emission factor value without a citation** (`sourceUrl` + `sourceLocator`). Research notes: `docs/research/factors.md`.
- **No real bills, receipts or images in the repo** (PDPA, Gemini free-tier terms). Mask account numbers before saving.
- **Never add Co-Authored-By or "Generated with Claude Code" lines to commits or PRs.**

## Git

Conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `docs:`). Branch per issue `feat/<issue-number>-<slug>`, PR into `main`, rebase on `main` before merging. `main` must always build and deploy: `npm run check` (typecheck, lint, test) runs in the pre-push hook. Enable hooks once per clone: `git config core.hooksPath .githooks`.

Each agent session works in its own worktree: `git worktree add ../CarbonSutra-<issue> -b feat/<issue>-<slug> origin/main`, then `npm ci` there. Sessions sharing one working tree commit each other's edits and move each other's HEAD.

## Structure and review

Route logic is a function in `src/lib/<area>/` with injected dependencies, unit-tested; `deps.ts` in that folder wires production I/O; the route stays thin. Reference: `src/lib/ai/extract.ts`. Reviewers also apply `CODING_STANDARDS.md`.

## Ownership (avoids merge conflicts)

- Person A: `src/app/(ui)/**`, `src/components/**`, `src/app/api/share/**`.
- Person B: `src/lib/ai/**`, `src/lib/engine/**`, `src/lib/agent/**`, `src/app/api/**` (except `share`).
- Shared, change only via a small dedicated PR announced to the other person: `src/types/**`, `src/lib/db/**`, `src/lib/auth/**`, `src/lib/fixtures/**`.

## Next.js 16

This Next.js has breaking changes from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code. Cache Components is on: wrap every API route in `handle()` from `src/lib/auth/server.ts`, which keeps it dynamic.

## Commands

`npm run dev` · `npm run check` · `npm test` · `npm run build`. Local development against fixtures: copy `.env.example` to `.env.local` (`AUTH_DISABLED=true`).

Populate or refresh emission factors with `npm run seed:factors` (needs `FIREBASE_SERVICE_ACCOUNT_KEY`; `NEXT_PUBLIC_FIREBASE_PROJECT_ID` only if the key has no `project_id`, see `.env.example`). Keep service account key files outside the repo folder.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for chamitha1/CarbonSutra, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
