# MM Bazaar Migration — Persistent Handoff

This file is the continuity contract for every AI assistant/session working on this repository. Read it before making changes.

## Project identity
- Repository: https://github.com/rummon4443-cmyk/mm_bazaar_website
- Active migration branch: `migration/nextjs`
- Production branch: `main`
- Live site: https://mm-bazaar.web.app/
- Migration plan: [MIGRATION_PLAN.md](./MIGRATION_PLAN.md)
- Live progress ledger: [MIGRATION_STATUS.md](./MIGRATION_STATUS.md)

## Mandatory session-start procedure
1. Read this file, `MIGRATION_PLAN.md`, and `MIGRATION_STATUS.md` from the latest `migration/nextjs` branch, not from memory or an old chat.
2. Check the latest branch head and inspect recent commits/files before editing. The status ledger may lag if a previous session ended unexpectedly.
3. Continue from the first unchecked task in the status ledger. Do not repeat completed work unless verification is needed.
4. Inspect the actual source/schema/config before making architectural assumptions. Never invent database tables, columns, policies, env vars, routes, or API behavior.
5. Make all migration changes on `migration/nextjs` only. Never push migration work to `main` or deploy production without explicit approval.
6. Run available checks where possible. Clearly distinguish checks that passed, failed, or could not be run.
7. After each meaningful milestone, update `MIGRATION_STATUS.md` with commit SHA, changed files, evidence, test results, remaining risks, and the exact next task. Commit that update to this branch.
8. If context/token/chat limits are approaching, stop at a safe checkpoint: commit working changes, update the ledger, and leave a short handoff note in the chat. Do not leave half-described uncommitted work if avoidable.

## Hard safety rules
- Keep `main` and the live Firebase website untouched during migration.
- Never expose, copy into client bundles, or print secrets. Use placeholders in docs.
- Never put Supabase service-role keys in browser code.
- Preserve and test Supabase RLS; do not weaken policies to make the app work.
- Recalculate prices, discounts, shipping, coupon eligibility, and order totals in trusted server-side code.
- Do not run production data migrations, destructive SQL, or cutover actions without explicit user approval and a backup/rollback plan.
- Keep the baseline zero-budget. Flag any service that requires a paid plan, billing account, or payment method before adopting it.
- Preserve existing public URLs/SEO behavior; inspect the existing sitemap and prerender logic before changing routing.
- Keep existing Vite implementation intact until the Next.js replacement is verified and a deliberate cutover is approved.

## Working style
- User communicates in Bengali. Explain progress in Bengali, plainly and accurately.
- Be implementation-focused. Do not repeatedly ask permission for routine branch-scoped work already authorized.
- Do not claim code was built, tested, deployed, or verified unless the tool output proves it.
- When using GitHub API, target `migration/nextjs` explicitly.
- Prefer small, reviewable commits with descriptive messages.
- If a needed tool/action is unavailable, report the blocker and continue with the best safe alternative.

## How a new chat should resume
Start by checking the latest contents of these three files on `migration/nextjs`. Then inspect the latest commits and continue the next unchecked task in `MIGRATION_STATUS.md`. This repository, not the previous chat transcript, is the source of truth.


## Current checkpoint (2026-12-09)
Read `MIGRATION_STATUS.md` for the full verified ledger. The Next.js branch now includes read-only storefront/category/product routes, search, cookie-based Supabase Auth flows, a server-verified account summary, and a local cart that reuses the legacy `mmb_web_cart_v1` storage key. Checkout and order mutations are intentionally not active yet.

A proposed migration `supabase/migrations/20261209143000_restrict_direct_guest_order_cancel.sql` addresses the discovered direct guest-order cancellation RPC permission bypass. It is committed to `migration/nextjs` only and has NOT been applied to production. Review before applying.

Important validation blocker: the current execution environment cannot resolve GitHub/npm hosts, so npm install, package-lock generation, lint, typecheck, build, and browser tests remain unverified. The next assistant must not claim they pass. Use a network-enabled Node.js 22/npm 10 environment or verify the GitHub Actions run.

Next actions in order:
1. Obtain a real npm install, generate and commit `next-app/package-lock.json`, then run lint/typecheck/build.
2. Fix all errors surfaced by those commands.
3. Test Supabase signup/profile provisioning, login, password recovery, session refresh, and per-user RLS isolation.
4. Verify the 523 old sitemap URLs against the live-generated product/category routes.
5. Continue read-only orders/profile/reviews, then trusted checkout only after the RPC authorization issue is resolved.


### Latest customer-flow update
The account route now includes a server-side profile update action protected by `getClaims()` and existing own-row RLS, plus recent orders from `get_my_orders_safe()`. The live Auth insert trigger `on_auth_user_created` and its metadata contract have been verified read-only. Product detail exposes size/color choices and calculates variant availability using the legacy `variant_stock` key rules. See `MIGRATION_STATUS.md` and the additional customer-auth section in `MIGRATION_INVENTORY.md`.

Do not begin checkout/cancellation migration until the proposed guest-order RPC permission patch has been reviewed and applied/tested under explicit production approval. The patch is currently only a branch migration file.


### Latest order-tracking update
A guest tracking page now exists at `/track-order/`. It calls the live audited `track_order_by_phone_and_code` RPC, which validates the Bangladesh phone format and a 12–32 character order-code prefix, returns at most one order, and strips purchase/supplier fields from item JSON. It does not expose cancellation or query the orders table directly. See `MIGRATION_INVENTORY.md` and `MIGRATION_STATUS.md`.


### Latest product-review update
Product pages now display public reviews from the live `reviews` table using the audited public-read policy. Review submission is intentionally not present: the live authenticated-only `submit_review_atomic` RPC does not validate rating bounds or text length, so it needs a safe DB-side hardening patch before exposing a form. Details are in `MIGRATION_INVENTORY.md` and `MIGRATION_STATUS.md`.


### CI lockfile update (2026-12-09, latest verified checkpoint)
The npm lockfile is now committed at `next-app/package-lock.json` (branch head at time of update: `c39a9075efe5ee7d43ea3622f70df9f77193b27b`). GitHub Actions npm install succeeded (375 packages installed). That run then failed during the automated lockfile commit due to an add/add rebase conflict; lint, typecheck, and build did not run. The workflow was simplified and committed as `0b28c09d210a7b46b901053bd8e9981303c23a38` to use `npm ci` with the committed lockfile and avoid auto-commit races. Check the latest Actions run before proceeding. Do not claim tests pass until logs show they pass.


### Latest CI run and correction (2026-12-09)
A reproducible GitHub Actions run (`48311774098`) passed `npm ci` and ESLint, then found six TS18047 nullable-array errors in `next-app/components/cart/AddToCartButton.tsx`. The component now normalizes nullable size/color props to empty arrays. Fix commit: `281fe6ab4681a9ecf27c4b4eb5cc16aa724d49cc`. The production build was skipped in that run; inspect the new run triggered by the fix and continue resolving errors.


### Baseline validation now passes (2026-12-09)
GitHub Actions run `48311897853` completed successfully against code commit `281fe6ab4681a9ecf27c4b4eb5cc16aa724d49cc`. Verified steps: Node 22/npm 10 setup, `npm ci`, ESLint, TypeScript typecheck, and Next.js production build all passed. Latest docs-only branch head at checkpoint: `2ad75c20914c1936447621db968a728b191b180e`. Next: browser smoke tests, then audit legacy wishlist/support chat implementation and Supabase RLS/RPC before migration; do not assume write authorization.


### Wishlist and customer-support checkpoint (2026-12-09)
The migration branch now has a local wishlist using legacy storage key `mmb_web_wishlist_v1`, product-card/detail heart toggles, and a `/wishlist/` page. Wishlist state is intentionally local, as in the Vite app. A signed-in customer support chat exists at `/support/`; server actions verify `auth.getClaims()`, derive the user ID from claims, and write only under the existing own-chat RLS policies. Live RLS policy definitions were checked read-only: `chats_own_or_admin` and `chat_msgs_own_or_admin` constrain user access to `auth.uid()::text` or the private support manager helper.

Latest app commits include `5aba723fc715c3274cdef4cbb795794dda263f46` (dynamic support route). The associated Actions run `48313894109` was in progress when checked. Earlier run `48313755828` passed npm ci, lint and typecheck but failed build because authenticated support was statically prerendered without build-time Supabase environment variables. The route is now `force-dynamic`; verify the new run before claiming success. Browser tests are still outstanding.

Next: verify current CI; fix remaining build errors; add Playwright smoke coverage; compare all 523 legacy sitemap URLs against the dynamic sitemap; then inspect the exact order-placement RPC SQL/grants before implementing checkout. Do not apply the guest-cancel SQL patch or deploy without explicit approval.


Validation follow-up: run `48313894109` completed SUCCESS against app commit `5aba723fc715c3274cdef4cbb795794dda263f46`; npm ci, lint, typecheck, and Next production build all passed. Latest progress and next actions are in `MIGRATION_STATUS.md`. Docs were subsequently committed without app-source changes.


### Checkout and SEO URL checkpoint (2026-12-09)
The migration now has a `/checkout/` page and server action calling the audited existing `place_order_with_guest_token` RPC via the cookie-aware server client. The action validates inputs and deliberately does not accept client-side prices/totals/shipping/tax/discount; the database function recomputes all of those and handles stock/coupon validation. Guest order IDs and returned access tokens are saved under legacy browser storage keys. Order confirmation page added. No real order was placed; payment TrxID collection exists but gateway verification/webhook does not.

Read-only SQL audit of the live order RPCs is documented in `MIGRATION_STATUS.md`; guest cancellation remains disabled because the separate direct cancellation RPC permission bypass is not fixed in production.

SEO: `next-app/lib/storefront/legacy-sitemap-urls.json` now contains the exact 523 URLs from the existing sitemap, and `app/sitemap.ts` unions those URLs with current dynamic products/categories. The comparison found 3 old category URLs excluded by the thin-category threshold and 14 new/current product URLs; the union should preserve all old URLs and add the 14 current URLs. Runtime XML still needs browser verification.

CI run `48314814023` completed SUCCESS against code commit `3c76444be20bbdf6f50e567c97b07f21a1eae949` (npm ci, lint, typecheck, build all pass). Docs-only progress commit follows in the status ledger. Next priority: browser tests and a non-production checkout integration test; no production order/DB/deployment changes.


### PWA foundation checkpoint (2026-12-09)
Next.js now includes the migrated PWA manifest, legacy icon assets, app/apple icon metadata, browser install prompt + iOS Add to Home Screen guide, service-worker registration, static asset caching, and offline fallback page. The worker intentionally does not cache HTML, Supabase API responses, authenticated data, or product/category navigation. Browser install/offline lifecycle testing is still pending. CI run `48315338655` completed SUCCESS against app commit `e45f86aef0f7769dfed7dac79eed554155f9b762` (npm ci, lint, typecheck, build all pass). Full remaining acceptance list is in `MIGRATION_STATUS.md`.


### Guest order history checkpoint (2026-12-09)
Added `/my-orders/` for token-protected guest order history. It reads the existing guest order ID/token localStorage keys and calls the audited `get_guest_orders_with_token` RPC only; no direct orders-table query and no cancellation UI. Order history links are available from homepage and confirmation. CI run `48315638851` completed SUCCESS against code commit `6c818960ab8e12226a5df0d7527401f9267c4482` (npm ci, lint, typecheck, build all pass). Actual guest token/order browser verification remains pending. See `MIGRATION_STATUS.md`.


### Storefront quick-add checkpoint (2026-12-09)
Homepage, category, and search product cards now include variant-aware add-to-cart controls, using live public size/color/variant-stock columns and the shared local cart. Brand-search query was expanded after CI caught missing variant fields. Run `48316326035` completed SUCCESS against app commit `a4c884adafc7c71ca633b0f899afd37f159816e2` (npm ci, lint, typecheck, production build all pass). Manual browser interaction/stock persistence/mobile checks remain outstanding.


### Browser automation update (2026-12-09)
Playwright desktop Chromium and Pixel 7 mobile Chromium smoke tests have been added under `next-app/e2e/`, with a dedicated GitHub Actions workflow at `.github/workflows/nextjs-browser-tests.yml`. The first suite covers the cart empty state, legacy cart hydration/quantity/removal persistence, login password-reset mode, PWA manifest, and service-worker registration. It intentionally does not create real accounts/orders or write to production Supabase. The workflow result is pending; check GitHub Actions before claiming browser tests pass. See the latest section of `MIGRATION_STATUS.md` for exact scope and remaining tasks.


### Playwright runner correction
The first Playwright workflow run failed before building or running tests because `ubuntu-latest` resolved to Ubuntu 26.04, unsupported by Playwright 1.58.2. The browser workflow now pins `ubuntu-24.04`. Verify the rerun before treating browser tests as complete.


### Browser smoke test environment follow-up (2026-12-09)

- Browser run `48318112037` on code commit `7be8a27b6db632ba076a3e9941be7de948d9a42a` got past Chromium install and production build, but Playwright never began tests: the webServer timed out because `proxy.ts` requires Supabase public env values and the workflow did not provide them.
- Fix committed in `b8c6b3f7c8b8a563f2b7818a8ce3c89af4de5371`: `playwright.config.mjs` now supplies deliberately invalid `supabase.invalid` test settings to the Playwright webServer only. This avoids secrets and live project access; current browser tests are UI-only.
- Status ledger updated in `7cb8c6b5d8c90d2d26370a96268221f73b7f9d14`.
- Check the workflow run triggered by `b8c6b3f7...` before claiming browser test success. If it passes, add broader UI/sitemap tests next. Do not use production credentials or submit real orders in browser tests.
