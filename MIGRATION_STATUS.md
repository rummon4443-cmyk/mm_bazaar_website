# MM Bazaar Next.js Migration — Status Ledger

Last updated: 2026-12-09

## Current state
- [x] User approved migration work and parallel branch workflow.
- [x] Created branch `migration/nextjs` from `main`.
- [x] Added initial migration plan.
- [x] Added persistent cross-chat handoff instructions.
- [x] Complete repository source, client-service, SQL-migration, Edge Function, env-example, SEO, and deployment inventory (repository-level only; live DB/RLS audit still pending).
- [ ] Create Next.js foundation (decision recorded: build in isolated `next-app/` to preserve Vite root).
- [x] Initial read-only homepage, category, and product detail routes plus dynamic sitemap/robots metadata added; route parity and runtime validation remain pending.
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


## Milestone update — live database audit and Next.js foundation
- Date: 2026-12-09
- Live Supabase inspection: connected project `mm-bazaar` is `ACTIVE_HEALTHY`; 24 public tables returned, all with RLS enabled; 50 public RLS policies; 46 applied migration records.
- Repository migration gap: only 3 SQL migration files are checked into this repo, so it is not a complete replayable history. Do not apply these files to a fresh DB as if they were a baseline.
- Security warning: Supabase advisor reports 10 SECURITY DEFINER functions executable by anon. A concrete guest-order cancellation authorization bypass exists in the directly executable `public.cancel_order_atomic(text)`: its guest-order path skips owner validation and does not check the guest token. The intended wrapper `cancel_guest_order_with_token` does check the token. No production database change was made. Escalate for explicit user approval to remediate production permissions/function safely.
- Next foundation: created in isolated `next-app/` so root Vite/Firebase deployment stays intact.
- Stack versions: Next.js 16.5.1, React/React DOM 19.3.1, Tailwind CSS 4.3.3, Supabase SSR 0.12.7, Supabase JS 2.120.0; Node engine >=22.
- Foundation files: package manifest, strict TS config, Next config, ESLint flat-compatible config, Tailwind/PostCSS, App Router root layout/home scaffold, public env example, Supabase browser/server clients, Next 16 `proxy.ts` session refresh using `auth.getClaims()`, README, and CI validation workflow.
- Relevant commits: inventory `5be8cad5b513f6b90447bf77e0288026fed347f9`; Next foundation commits include `d86c51ee25fc8253df501b981fc99ffd8cc73bfc`, `3241b4c0b597a587e624ff85e396ef37a9dad007`, `68f6778308ad1c5f9e39e24c176f630cefb69922`, `5f162e2dd69ef07d66ce4cd46fdea9cf286024c5`, and CI workflow `f88bfe1aa17d9b38367b50740ecd1c10cf43946d`.
- Tests: no local npm install/build/lint/typecheck has been run. GitHub Actions run lookup for the CI workflow commit returned no runs at the time checked. Do not claim the scaffold builds yet.
- Risks: no package lockfile committed yet; dependency install must generate and commit a reproducible npm lock. CI must be observed and fixed if it starts.
- Next tasks:
  1. Verify CI workflow execution and fix any config/build issues.
  2. Generate and commit `next-app/package-lock.json` from a real npm install.
  3. Export authoritative public schema/types and inspect complete grants/function definitions, especially the guest cancellation bypass; do not mutate production DB without approval.
  4. Implement read-only product/category server data access and preserve existing product/category URL formats.


## Milestone update — read-only catalog routes
- Date: 2026-12-09
- Added a generated Supabase `Database` TypeScript schema from the live public schema and applied it to the browser/server/proxy clients.
- Added a separate anonymous public-data Supabase client for catalog reads. It does not use or persist a customer session.
- Added read-only storefront data access for active categories, banners, and latest products. Product queries explicitly select the live anon-safe column allowlist; no `select("*")` is used.
- Added Next.js homepage catalog, category pages at `/category/{slug}/`, product detail pages at `/product/{id}/{slug}/`, dynamic sitemap and robots metadata.
- Set `trailingSlash: true` and preserved the legacy ASCII slug behavior and old Firebase canonical base while migration is still isolated.
- Added responsive storefront styles. Product page currently links order intent to the existing live website; cart/checkout are not migrated yet.
- Commits: generated DB types `fb4deb68b13626a790f7de0fd98e839ad03361ed`; catalog helpers `c705829b91d9e3fdf28ff013b2d22d43cea0580f`; homepage `4ee444bd58941a84db4c1125163a04ac35d9522e`; category/product routes `2b26dcbb5aa73518d3110c73afbdf1b139da72c0` and `3cc6d748184164d0f5035de49958aba5c3b10e10`; sitemap `118a87bd5d0a91bf708f51ce9dfa6b1f5ffa23b2`.
- Tests: still not run. This environment cannot reach GitHub/npm from the container, and GitHub Actions lookup returned no run for the new validation workflow. No build/typecheck success is claimed.
- Next: obtain a real npm install/lockfile and run CI; then compare generated sitemap URLs with all 523 existing URLs, and add browser tests for home/category/product routes.


## Architecture decision update
- Date: 2026-12-09
- Updated `MIGRATION_PLAN.md` in commit `435fc1b9fe21684fd3465f85cd4f053c1fee1b70`.
- Drizzle is explicitly deferred. The migration will use the generated Supabase TypeScript schema and Supabase JS first, preserving the existing live database and its 46-migration history.
- No production database changes or deployment have been performed.


## Validation configuration correction
- Date: 2026-12-09
- Updated `next-app/eslint.config.mjs` to use the native flat-config exports from `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`, matching Next.js 16 guidance. Removed the obsolete FlatCompat dependency.
- Commits: ESLint config `16402bfa9ddbdb0a2bc7a8f8783e870f8962b7cc`; package cleanup `3189079ca9ccd431e80c6280df04a8b0d0c3af22`.
- Still unverified by execution because dependency installation and GitHub Actions runs are unavailable in this session.
