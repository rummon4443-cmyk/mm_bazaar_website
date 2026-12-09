# MM Bazaar Next.js Migration — Status Ledger

Last updated: 2026-12-09

## Current state
- [x] User approved migration work and parallel branch workflow.
- [x] Created branch `migration/nextjs` from `main`.
- [x] Added initial migration plan.
- [x] Added persistent cross-chat handoff instructions.
- [x] Complete repository source, client-service, SQL-migration, Edge Function, env-example, SEO, and deployment inventory (repository-level only; live DB/RLS audit still pending).
- [ ] Create Next.js foundation (decision recorded: build in isolated `next-app/` to preserve Vite root).
- [ ] Migrate read-only catalog and SEO routes.
- [ ] Migrate customer and commerce flows.
- [ ] Add automated tests and deployment validation.
- [ ] Review and approve production cutover.

## Verified repository facts
- Repository: https://github.com/rummon4443-cmyk/mm_bazaar_website
- Active branch: `migration/nextjs`
- Production branch: `main`
- Live site: https://mm-bazaar.web.app/
- Baseline commit inspected: `229b897d108330db071c911dd6334ebe4e8ebc0f`
- Migration plan commit: `08daf5f27b9af04e49e40f6ef652f8766df5f4f5`
- Baseline app: React 19 + Vite 8 + TypeScript + Tailwind CSS 4.
- Existing backend integration: custom Supabase REST service.
- Hosting currently configured for Firebase Hosting.
- Existing sitemap contains 523 `<loc>` entries.
- Existing repo contains `package-lock.json` and `bun.lock`; package manager decision/install has not yet been made.

## Work completed
### 1. Migration branch and plan
- Created `migration/nextjs` from `main`.
- Added `MIGRATION_PLAN.md`.
- Commit: `08daf5f27b9af04e49e40f6ef652f8766df5f4f5`
- No changes to `main` or production.

### 2. Cross-chat continuity
- Added `AI_HANDOFF.md` with mandatory session-start, safety, checkpoint, and resume procedures.
- Added this `MIGRATION_STATUS.md` as the persistent task ledger.
- Commit SHA: see the commit that adds these two files in branch history.

## Not done yet (do not imply otherwise)
- No Next.js app scaffold has been created.
- No dependency installation or lockfile regeneration has occurred.
- No database schema/RLS audit has been completed.
- No build, lint, unit, browser, or end-to-end test has been run for a Next.js app.
- No production deployment or cutover has occurred.
- Live-site user journeys have not been successfully browser-tested.

## Immediate next task
Perform a source-of-truth inventory on `migration/nextjs`:
1. Read `.env.example` and document variable NAMES only; never expose values that look like secrets.
2. Read `src/services/supabase.ts` and `src/types/store.ts`.
3. Read every SQL migration under `supabase/migrations/` and the Edge Function implementation.
4. Inspect GitHub workflows, `vite.config.ts`, `firebase.json`, `scripts/prerender-seo.mjs`, `server.mjs`, and sitemap URL patterns.
5. Record discovered tables, columns, RLS policies, auth flows, route/URL patterns, environment variables, and deployment assumptions in a new `MIGRATION_INVENTORY.md`.
6. Only after the inventory, decide the Next.js directory/layout strategy and create the smallest runnable Next.js foundation on this branch.

## Checkpoint format for future updates
For every milestone, append:
- Date
- Summary
- Commit SHA
- Files changed
- Commands/checks run and exact results
- Risks/open questions
- Next concrete task

Never mark a task complete without evidence.


## Milestone update — repository inventory
- Date: 2026-12-09
- Summary: Inspected the existing Supabase REST/Auth client, TypeScript store types, three taxonomy SQL migrations, category-audit Edge Function, environment example, Vite/Firebase configuration, deployment workflows, and SEO prerender route helpers.
- Inventory document: `MIGRATION_INVENTORY.md`
- Commit SHA: `72c09a8376b6a1cf8bffb08d7a1f1e53d47ee1bd`
- Findings: identified 9 website-facing PostgREST tables, 4 additional taxonomy/review tables, 7 storefront RPCs, URL patterns for home/category/product, manual localStorage auth, Realtime subscriptions, and build-time SEO snapshot behavior.
- Important limitation: repository migrations do not include the complete base schema or full RLS policies. Live database catalog, grants, RLS and checkout RPC definitions remain unverified.
- Tests: documentation-only inventory; no app build/test run.
- Risks: do not implement trusted order flow or admin mutations until database functions/RLS are audited.
- Next task: create isolated Next.js foundation under `next-app/`, preserving root Vite setup.
