# MM BAZAAR Next.js Migration — Live Status

Last updated: 2026-12-09

## Current state

- Repository: `rummon4443-cmyk/mm_bazaar_website`
- Migration branch: `migration/nextjs`
- Production branch: `main`
- Current production website: https://mm-bazaar.web.app/
- Strategy: parallel migration under `next-app/`; root Vite/Firebase website remains untouched.
- Package manager selected for the Next.js workspace: npm.
- Runtime target: Node.js 22+.
- No production website deployment, production database mutation, or branch merge has been performed.

## Completed implementation

- [x] Migration branch and durable handoff documents created.
- [x] Repository source/config/SEO/deployment inventory recorded in `MIGRATION_INVENTORY.md`.
- [x] Live Supabase public schema, RLS, grants, and selected RPC authorization paths inspected read-only.
- [x] Next.js 16.5.1 App Router foundation, React 19.3.1, Tailwind CSS 4, TypeScript, ESLint flat config.
- [x] Generated Supabase public-schema TypeScript types.
- [x] Typed browser, server, proxy-session, and anonymous public-data clients.
- [x] Next.js 16 `proxy.ts` session refresh uses `auth.getClaims()`.
- [x] Read-only home, category, and product-detail routes.
- [x] Dynamic sitemap and robots metadata routes.
- [x] Search route for product title and brand.
- [x] Supabase email/password login, registration, password-reset email, PKCE callback, and password update screen.
- [x] Server-verified account summary and server-side sign-out action.
- [x] Cart provider, legacy localStorage key compatibility (`mmb_web_cart_v1`), product add-to-cart, quantity controls, remove/clear, and cart page.
- [x] Responsive styling for storefront, authentication, account, search, and cart.
- [x] Proposed SQL permission hardening migration for direct guest-order cancellation helper committed to this branch only.

## Verified live Supabase facts

- Project status observed: `ACTIVE_HEALTHY`.
- Public schema contains 24 tables.
- All 24 public tables had RLS enabled at audit time.
- 50 public RLS policies were returned.
- 46 migration records are applied in the live project.
- Only 3 SQL migration files are currently checked into this repository; they are not a complete replayable database baseline.
- Live counts at last read-only check: 511 active products and 33 active categories. 22 categories currently have at least 3 active products.
- Existing committed sitemap previously contained 523 URLs. Exact URL-by-URL parity against the live-generated sitemap remains pending; do not assume the new count must remain 523 as catalogue data changes.
- Product catalog code explicitly selects public product columns. Do not use `select("*")` on products because internal supplier/purchase/audit fields are not granted to anon.

## Security finding — production database NOT changed

The live function `public.cancel_order_atomic(text)` is SECURITY DEFINER and had EXECUTE granted through PUBLIC, which allows anon and authenticated callers to invoke it directly. Its guest-order path skips owner validation and does not verify a guest token. The intended wrapper `public.cancel_guest_order_with_token(text,text)` does validate the token.

A proposed migration is committed at:
`supabase/migrations/20261209143000_restrict_direct_guest_order_cancel.sql`

It revokes direct EXECUTE from PUBLIC, anon, and authenticated while preserving the wrapper grants. It contains SQL assertions for the intended grants. **This file has not been applied to the live database.** Before applying, review the migration and confirm that no other legitimate caller depends on direct execution. Do not deploy checkout/cancellation flows until this is resolved and tested.

Other advisor findings remain for review, including SECURITY DEFINER function exposure, anonymous-access policy warnings, disabled leaked-password protection, and mutable search_path on `public.mmb_normalize_search`. Do not treat the advisor count alone as proof that every function is exploitable.

## Validation status

- [x] Generate and commit `next-app/package-lock.json` from a real npm install.
- [x] Run `npm run lint` in GitHub Actions.
- [x] Run `npm run typecheck` in GitHub Actions.
- [x] Run `npm run build` in GitHub Actions.
- [x] Verify the application validation workflow passes on commit `89a24d80bb83259ee4615ce3aea20e1dc2618b4c` (run `48317925306`).
- [x] Implement storefront, category/product/search, auth/account, cart, wishlist, support, checkout, guest order history/tracking, and PWA routes/features.
- [x] Preserve the 523-entry legacy sitemap snapshot and union it with current catalog URLs in sitemap code.
- [x] Add Playwright desktop/mobile browser tests and a dedicated workflow; first run exposed Ubuntu 26.04 incompatibility, now pinned to Ubuntu 24.04. Rerun `48318112037` is pending.
- [ ] Verify browser tests pass on desktop and mobile.
- [ ] Runtime-test sitemap XML with configured non-production Supabase and assert all legacy URLs plus current URLs.
- [ ] Test Auth profile provisioning and RLS user isolation in a non-production project.
- [ ] Test checkout, guest token lifecycle, chat isolation, stock/coupon concurrency in non-production.
- [ ] Complete visual parity, accessibility, performance and PWA install/offline QA.
- [ ] Verify Cloudflare/Next adapter compatibility and hosting cost constraints.
- [ ] Prepare backup/rollback and get explicit cutover approval.

### Checks that could not be run

- Container attempt to clone the GitHub repository failed because this environment could not resolve `github.com`.
- npm registry access is likewise unavailable from this execution environment; no local npm install, lockfile, lint, typecheck, or build has been completed.
- GitHub Actions run lookup for commit `48c2adfca6494455e718a2b21a45b550927b0a44` returned an empty run list at the time checked. Workflow state itself was reported as active, but no successful run is verified.
- No browser automation was available for end-to-end verification.

## Latest milestone — authentication, search, cart, and security patch proposal

- Date: 2026-12-09
- Commits (representative):
  - Auth form: `283752e12fab2793c2202f6298848b1923076299`
  - Auth callback: `2660a22793096fe6f2c38ee16206a264d77484f5`
  - Account route: `26ff988228afbde9bae82a6441d07ddcd50c8432`
  - Cart provider: `05c8b02884b78d6a87f6f86e0379f03101bc5cfd`
  - Cart page: `8de394109bb0838410f79585ba9b21e8bfd57523`
  - Search page: `6f92f167ec08afffc7f13883b69b6d0d0c92aa02`
  - Storefront/cart styles: `26a3b41e965369422a06a1528125e7b0b5ffbaab`
  - Proposed DB permission migration: `4a951ff668ef981c2a164f3ac5954542f0666ee5`
- Files changed in this milestone include `next-app/app/login`, `next-app/app/auth/callback`, `next-app/app/reset-password`, `next-app/app/account`, `next-app/components/auth`, `next-app/components/cart`, `next-app/app/search`, `next-app/app/globals.css`, `next-app/app/layout.tsx`, and the proposed Supabase SQL migration.
- Test result: implementation commits created; runtime/build/test status remains unverified for the reasons above.
- Risks: cart is local-only and not connected to checkout; checkout remains intentionally disabled. Auth redirect URLs must be added to Supabase Auth configuration before testing deployed login. Signup relies on the existing Auth-to-`users` profile provisioning behavior and needs an integration test.
- Next concrete task:
  1. Fix any static/type issues surfaced by a real Node/npm build.
  2. Generate npm lockfile and get CI running.
  3. Verify signup creates a `public.users` row and that RLS isolates user profile reads/writes.
  4. Add profile editing and order-history read-only view only after RLS checks.
  5. Resolve the guest-cancel RPC permission finding before checkout/cancel functionality is enabled.

## Instructions for the next AI session

Read `AI_HANDOFF.md`, this file, `MIGRATION_PLAN.md`, and `MIGRATION_INVENTORY.md` from the latest `migration/nextjs` branch before editing. The GitHub branch and these documents are the source of truth, not prior chat history.


## Follow-up milestone — profile editing, order history, and product variants
- Date: 2026-12-09
- Added a server-side profile update action. It verifies the cookie session with `getClaims()`, validates name/phone/address, and updates only the authenticated user's `public.users` row under existing RLS.
- Added recent order history using the typed `get_my_orders_safe()` RPC; the account page does not query the orders table directly.
- Verified live Auth provisioning: `auth.users` AFTER INSERT trigger `on_auth_user_created` calls `public.handle_new_auth_user()`, which creates a `public.users` customer row using name/phone metadata.
- Verified live `public.users` RLS: own-row insert, own/admin select, and own/admin update policies are present. Details appended to `MIGRATION_INVENTORY.md`.
- Added size/color selectors and legacy-compatible variant stock calculation on product detail. JSON fields are normalized before use.
- Commits: profile action `d415428b7906bf2537347cf805760536b5f0b72f`; account page `fcd655c9e661e9d208df899d0c5b3258c656689b`; account styles `aa84b9840d0a5a71f68556cfd7d0522212e7d5e1`; variant stock helpers `f28b175a135eef5d52b4e512f88496f9ee0d854b`; product page variant integration `143db88ba6fbb6ad6ed5cfc64a5a2993425b1de2`.
- Tests: no install, typecheck, lint, build, or browser test was run. Code remains unverified until a network-enabled npm environment is available.
- Risks: auth redirect URLs still need configuration in Supabase Auth; signup trigger/profile behavior is schema-verified but no live test signup was created. The account history RPC is safe by design but still needs an authenticated integration test.
- Next: static review for JSON/type mismatches; generate npm lockfile and run build; then add read-only reviews and guest order tracking only after verifying exact RPC permissions and token handling.


## Follow-up milestone — guest order tracking
- Date: 2026-12-09
- Verified live `track_order_by_phone_and_code(text,text)` definition and grants read-only. It requires a valid Bangladesh phone number, 12–32 normalized alphanumeric order-code characters, matches the order-id prefix and phone, returns at most one order, and strips supplier/purchase fields from returned item JSON.
- Added `/track-order/` with phone/order-code validation and a UI for order status, total, items, and selected courier fields. It uses the existing RPC and does not query `orders` directly.
- Preserved the legacy thin-category SEO rule by marking category pages with fewer than 3 products as noindex.
- Added compact mobile navigation wrapping.
- Commits: tracking component `2f788f768c7399fca697639ca379a9bdea24c5c7`; route `2f3404843fdeb916a1accca957a9e1e8afa54a01`; category noindex `765ad8d10888f1349c74fbb6a5775bbbf0f388c2`; mobile navigation CSS `c6cc3276de4dce76987a9d6e673009efa7036bd8`.
- Tests: no local runtime or browser tests. RPC authorization/validation was inspected in the live database without mutating it.
- Risks: order tracking is still untested with a real test order; the function is publicly executable by design and must remain input-validated. Checkout/cancellation remains disabled in Next.js.
- Next: obtain a network-enabled npm install/build, fix static errors, then implement product reviews and wishlist only after auditing their RPC/policy contracts.


## Follow-up milestone — public product reviews
- Date: 2026-12-09
- Audited the live reviews RLS policy and anon column grants. Public SELECT is enabled.
- Added read-only review display to product detail, selecting only `id,user_name,rating,text,reply,created_at`, newest first, limited to 20.
- Audited `submit_review_atomic`: it requires authenticated role and prevents duplicate reviews per user/product, but does not validate rating bounds or text length. Review submission is intentionally not exposed until the database RPC is hardened.
- Commits: product review query/UI `9f69b37ce4840a5e65083484333283ffc8ad4c13`; review styles `2d1d9d4085e45856a2a0e7e40fffbb59764036c7`; query simplification `2d882127c7a377a72cbf06b59b3b77f725044b1d`.
- Tests: database policy/grant/function definitions inspected read-only. No Next.js build or browser test has run.
- Next: complete a static pass across the current app, then get a real npm lockfile/install/build. Continue wishlist and support chat after auditing their data access and RLS.


## CI and lockfile checkpoint — 2026-12-09

- Re-inspected the latest branch head at session start: `c39a9075efe5ee7d43ea3622f70df9f77193b27b` (`chore(next): generate npm lockfile`). The previous handoff's claim that a lockfile was still missing was stale.
- `next-app/package-lock.json` now exists on this branch (lockfile v3, generated by npm 10.9.9 / Node 22 in GitHub Actions). The install step succeeded and installed 375 packages.
- Inspected workflow run `48311235387`: npm install succeeded, but the job failed while committing the lockfile because a concurrent/previous workflow had already added the same path, producing an add/add rebase conflict. Lint, typecheck, and production build were skipped. This was a CI workflow race, not an application build result.
- Updated `.github/workflows/nextjs-validation.yml` to use the committed lockfile with `npm ci`, cache against `next-app/package-lock.json`, read-only repository permissions, and no automatic lockfile commit/rebase. This change is committed as `0b28c09d210a7b46b901053bd8e9981303c23a38`.
- The workflow should now run on the workflow-file push. Its result must be checked before claiming lint/typecheck/build success.
- Current next task: inspect the new GitHub Actions run and fix any actual lint, TypeScript, or Next production-build errors. Then add browser-level smoke tests and continue wishlist/support-chat feature audit.
- No production DB, `main`, or live Firebase changes were made.


## First reproducible CI result and type fix — 2026-12-09

- Workflow run: [48311774098](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48311774098).
- `npm ci --no-audit --no-fund`: passed.
- `npm run lint`: passed.
- `npm run typecheck`: failed with six TS18047 errors in `components/cart/AddToCartButton.tsx`; nullable `sizes` and `colors` props were accessed without normalizing null.
- `npm run build`: skipped because typecheck failed.
- Fixed by normalizing the props to `availableSizes = sizes ?? []` and `availableColors = colors ?? []`, and using those non-null arrays throughout the component.
- Fix commit: `281fe6ab4681a9ecf27c4b4eb5cc16aa724d49cc`.
- The push triggers a fresh CI run. Check it next; fix any additional type/build issues until all three gates pass.


## Validation milestone — all baseline CI gates green (2026-12-09)

- Successful GitHub Actions run: [48311897853](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48311897853).
- Commit under test: `281fe6ab4681a9ecf27c4b4eb5cc16aa724d49cc`.
- Node.js 22 / npm 10 environment.
- `npm ci --no-audit --no-fund`: PASS.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS after nullable variant-array fix.
- `npm run build`: PASS.
- The workflow run concluded `success`; all validation steps completed successfully.
- Documentation commits after the tested code commit do not alter app source: `d3ae76d9b5882ef54ce0dd90857cfd7d654ac32f` and `2ad75c20914c1936447621db968a728b191b180e`.
- Current branch head at documentation checkpoint: `2ad75c20914c1936447621db968a728b191b180e`.
- Next work: browser-level smoke tests and an evidence-based audit/implementation plan for wishlist and support chat. Continue auditing the legacy implementation and live RLS/RPC contracts before adding writes. Then verify sitemap parity and mobile behavior.
- No production database, `main`, or live deployment changes.


## Wishlist and customer-support milestone — 2026-12-09

- Added a client-side wishlist provider using the exact legacy key `mmb_web_wishlist_v1`; it validates stored IDs, deduplicates them, and avoids writing until hydration completes.
- Added wishlist toggle controls to storefront product cards and product detail pages, plus a responsive `/wishlist/` page that resolves saved IDs through the public safe product-column allowlist. The saved collection remains browser-local, matching the legacy behavior.
- Added authenticated `/support/` chat page and server action. It verifies the Supabase cookie session with `auth.getClaims()`, derives the user ID from verified claims, reads the user's own profile, upserts the chat row using the user's ID, and inserts the message. Message text is trimmed and capped at 2,000 characters. No service-role key or anonymous write path is used.
- Read-only re-audit of live RLS confirmed `chats_own_or_admin` and `chat_msgs_own_or_admin` apply to authenticated users; both constrain chat ID to `auth.uid()::text` or the existing private chat-manager helper. The Next.js actions only use the own-user path.
- Key implementation commits: wishlist provider `298b370f`, wishlist button `10f78eef`, wishlist page `07fbd2f4`, global integration `daf46eca`, product card integration `8adda62e`, customer support actions/page `ea1ff74f` / `00516a88`, chat UI CSS `2dc329ef`, support navigation `15095158`.
- CI debugging found and fixed React hook lint issues in wishlist hydration/loading and a nullable claims access in the support action. Support route is now explicitly dynamic to avoid build-time evaluation of authenticated Supabase access.
- Latest validation run for the dynamic-route fix: `48313894109` (commit `5aba723f`) was still running at the time this status was updated. Previous run `48313755828`: npm ci PASS, lint PASS, typecheck PASS, build FAILED because `/support` was prerendered without Supabase env vars; the route has since been marked `force-dynamic`. Recheck the latest run before claiming a green build.
- Browser/e2e tests have not been run. The wishlist and support chat require browser verification with a configured Supabase Auth session.
- No production DB, `main`, or live deployment changes.

### Next tasks (priority order)
1. Verify run `48313894109`; fix any remaining build errors until npm ci, lint, typecheck, and production build all pass on the latest code.
2. Add Playwright browser smoke tests for home/category/product/search/login/account/cart/wishlist/support/order tracking.
3. Complete a mechanical comparison of the 523 existing sitemap URLs against the live-generated Next.js URL set, including URL case, slug, trailing slash, and active/inactive product behavior.
4. Audit and implement trusted checkout against the existing `place_order_with_guest_token` RPC only after re-reading its exact SQL definition and grants; do not trust client totals.
5. Keep guest cancellation disabled until the proposed direct-RPC permission hardening is reviewed and explicitly applied/tested with approval.
6. Continue PWA, visual parity, mobile, performance, and deployment-adapter acceptance work.


## Validation result for wishlist/support milestone

- GitHub Actions run [48313894109](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48313894109) completed with conclusion `success`.
- Tested commit: `5aba723fc715c3274cdef4cbb795794dda263f46`.
- `npm ci`: PASS.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run build`: PASS, including dynamically rendered authenticated support route.
- Documentation-only commits after the tested code commit: status `42414bc556e2ae296390333a937f22895acacd64`, handoff `5ce2ae53df7ef5b24af35f7d606ed3410de7e97f`, inventory `48982d45b28e5d7625e3568e34bfcd09808c0c47`.
- No Playwright/browser test has been run; no real customer account or chat message was created for testing.


## Checkout and SEO URL preservation milestone — 2026-12-09

- Audited the exact live SQL definitions and EXECUTE grants for `place_order_with_guest_token` (both supported signatures) and `place_order_atomic` read-only. The wrapper creates a random 32-byte guest access token and stores only its SHA-256 hash. The atomic function validates customer name, Bangladesh phone, address, note length, delivery zone, maintenance/guest-checkout toggles, account blocked status, payment method availability, required TrxID, item count/quantities, active product/stock/variant stock, and coupon expiry/usage/minimum order. It recalculates item prices, shipping, free-delivery threshold, discount, tax and minimum order from live database data; then decrements stock and inserts the order in the same database transaction.
- Added a server action that validates the client payload and invokes only the existing `place_order_with_guest_token` RPC through the cookie-aware Supabase server client. It does not accept client prices, totals, shipping charge, tax or discount. The database function remains the source of truth.
- Added dynamic `/checkout/` UI with customer details, delivery zone, enabled payment choices, TrxID and optional coupon; cart-to-checkout link; guest order ID/token persistence using legacy storage keys; and an order-confirmation route. This is code-complete but has not been tested by placing a real order. Online payment TrxID is collected as in the legacy workflow; no payment gateway verification/webhook has been added.
- Hardened server action input handling against malformed runtime payloads. The existing guest cancellation permission finding remains unresolved; cancellation is not exposed in Next.js.
- Sitemap parity audit: the checked-in legacy sitemap has 523 unique URLs. A read-only live catalog snapshot at audit time produced 511 active-or-null products, 33 active-or-null categories, and 534 URLs from the then-current dynamic sitemap logic. The dynamic set contained 520 old URLs, missed 3 legacy category URLs (`books-learning`, `hair-care`, `home-living`) due the thin-category threshold, and added 14 current product URLs. Added a committed 523-entry legacy URL snapshot and changed the dynamic sitemap to union all legacy URLs with current eligible category/product URLs. Expected union from this snapshot is 537 unique URLs (all 523 old + 14 newly active/current URLs); verify final generated XML in a browser/runtime before cutover.
- Commits: checkout action `edeeec63`, checkout page `b36d682b`, form `e1bb5ed5`, confirmation `2e8b20be`, cart CTA `d94be7ad`, checkout styles `976ed72a`, server payload hardening `3c76444b`, legacy sitemap snapshot `11773b9a`, sitemap union `5e89de34`.
- Successful GitHub Actions run: [48314814023](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48314814023), tested code commit `3c76444be20bbdf6f50e567c97b07f21a1eae949): npm ci PASS, lint PASS, typecheck PASS, production build PASS.
- No browser checkout test, real order placement, payment verification, production database change, `main` change, or deployment was performed.

### Next tasks (priority order)
1. Add Playwright/browser tests for the core shopping journey, including wishlist, support, checkout form validation, and mocked/controlled order RPC response. Do not create real production orders as tests.
2. Inspect the live generated sitemap response from a configured Next runtime and mechanically assert it includes all 523 legacy URLs plus current new URLs.
3. Verify checkout using a dedicated non-production Supabase project/test data; test guest token retrieval, authenticated checkout, stock contention, coupons, and payment-method settings.
4. Implement order detail/history and guest token-based order lookup on Next.js; preserve the existing safe RPC boundaries.
5. Review the guest-cancel RPC permission patch separately; no application/deployment of production SQL without explicit approval.
6. Continue PWA, full visual parity, responsive QA, Cloudflare adapter proof, deployment/rollback and cutover planning.


## PWA foundation milestone — 2026-12-09

- Copied the existing four PWA icon assets into `next-app/public/`: Apple touch icon, 192px, 512px and maskable 512px.
- Added Next.js `app/manifest.ts` preserving the legacy app name, short name, description, standalone display, portrait orientation, colors and icon purposes.
- Added metadata icon references in the root layout.
- Added an install prompt component using `beforeinstallprompt` / `appinstalled` and an iOS Safari Add to Home Screen guide; exposed it on the storefront footer.
- Added a small service worker and offline fallback page. It caches same-origin static image/style/script/font resources only; it deliberately does NOT cache HTML pages, Supabase API responses, authenticated customer data, or product/category navigation. Product/category navigations remain network-only, and an offline navigation falls back to the offline page.
- PWA code commits: icon copy `627fa5b3`, manifest `f281c37b`, metadata icons `b531c342`, install prompt `9b24431e`, storefront install control `04a5ee43`, styling `93fedd6b`, service worker `fdb029ae`, offline page `f8b819d4`, registration component `1f8758dd`, root registration `e45f86ae`.
- Successful Actions run [48315338655](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48315338655) for commit `e45f86aef0f7769dfed7dac79eed554155f9b762`: npm ci PASS, lint PASS, typecheck PASS, production build PASS.
- PWA installation, update lifecycle, offline asset caching and offline fallback have NOT yet been manually tested in Chrome/Safari. No browser test has been run.

### Remaining acceptance work
- Browser/e2e tests for storefront, cart, wishlist, support and checkout; test order RPC only against non-production fixtures.
- Real browser validation of manifest/install prompt/service worker, offline behavior, responsive layouts and accessibility.
- Runtime sitemap XML assertion for all 523 legacy URLs plus current active URLs.
- Non-production Supabase integration tests for auth, RLS, chat and order placement.
- Payment gateway verification/webhooks, returns/refunds and cancellation remain incomplete. Guest cancellation must remain disabled until its direct-RPC authorization flaw is resolved through separately approved production DB work.
- Cloudflare adapter/hosting compatibility, cost check, backup/rollback and explicit cutover approval remain mandatory.


## Guest order history milestone — 2026-12-09

- Added `/my-orders/` to read the legacy browser-stored guest order IDs and access tokens, then call only the audited `get_guest_orders_with_token` RPC. The RPC validates the token hash and returns safe order summary/item data; the page does not query the orders table directly or expose cancellation.
- Added order-history links from the homepage and order-confirmation page.
- No token is exposed in URLs or rendered into page markup; it remains in the user's localStorage and is sent to the RPC in the request body.
- Commits: guest order history `84aefed5`, confirmation link `159c6f08`, home navigation `6c818960`, styles `ccc825dd`.
- Successful Actions run [48315638851](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48315638851), tested commit `6c818960ab8e12226a5df0d7527401f9267c4482`: npm ci PASS, lint PASS, typecheck PASS, production build PASS.
- Browser verification with an actual guest checkout token is still pending; no real order was created.


## Storefront quick-add parity milestone — 2026-12-09

- Added variant-aware add-to-cart controls to homepage product cards and shared category/search product cards. The controls use live product size/color/variant-stock fields and the existing cart provider; they do not trust prices from the browser for order placement.
- Expanded category, homepage, title-search and brand-search public product selects to include the safe variant fields needed by the card control.
- CI caught a missing variant-field select in the brand-search query; corrected it.
- Successful Actions run [48316326035](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48316326035), tested commit `a4c884adafc7c71ca633b0f899afd37f159816e2`: npm ci PASS, lint PASS, typecheck PASS, production build PASS.
- No browser interaction test has yet verified selector behavior, local cart persistence, stock-limit feedback, or mobile layout.


## Browser automation milestone — 2026-12-09

- Added Playwright browser smoke coverage in `next-app/e2e/storefront.spec.mjs` for cart empty state, legacy cart localStorage hydration/quantity/removal persistence, login-to-password-reset UI, PWA manifest, and service-worker registration.
- Added desktop Chromium and Pixel 7 mobile Chromium projects in `next-app/playwright.config.mjs`.
- Added `.github/workflows/nextjs-browser-tests.yml`: Node 22, locked app install, pinned Playwright 1.58.2 install without changing the app lockfile, Chromium install, production build, and browser tests.
- Added `npm run test:e2e` script.
- The tests deliberately avoid live account creation, real checkout submission, production orders, or database writes. They do not yet cover authenticated chat, live catalog/category/search pages, guest tokens, or checkout RPC behavior because those require controlled non-production Supabase fixtures.
- Tests have been committed but have NOT yet run in GitHub Actions at the time of this update. Do not report browser coverage as passing until the new workflow run completes successfully.
- Latest known branch head before this milestone: `b744a0d1f0eb1fdd330f791175e80f9b5ad8c27f`. The previous app validation run `48316326035` passed npm ci, lint, typecheck, and production build for app commit `a4c884adafc7c71ca633b0f899afd37f159816e2`.
- No production DB, `main`, or live deployment changes.

### Next actions
1. Verify the new browser workflow run and fix any test/build failures.
2. Add a non-production Supabase test project and deterministic fixtures for catalog, Auth/RLS, support chat, guest tokens and checkout RPC concurrency.
3. Add runtime sitemap XML assertions using a configured non-production Supabase environment; verify all 523 legacy URLs and canonical behavior.
4. Continue visual/accessibility/performance QA and Cloudflare adapter/hosting review. Keep guest cancellation disabled and do not apply the proposed SQL permission patch without explicit approval.


### Playwright runner compatibility correction — 2026-12-09

- First browser workflow run `48317925375` installed the application dependencies and pinned Playwright package successfully, then failed at browser dependency installation because GitHub's `ubuntu-latest` runner had moved to Ubuntu 26.04, which Playwright 1.58.2 does not yet support.
- This is a runner/Playwright OS compatibility issue, not an application or test assertion failure. Updated the browser workflow to use the supported `ubuntu-24.04` image. A new workflow run will verify the corrected environment.
- The separate application validation workflow run `48317925306` had already passed npm ci, ESLint and TypeScript typecheck and was still building when this note was written. Check its final result separately.


### Current branch checkpoint — 2026-12-09
- Latest migration branch commit before this documentation correction: `7be8a27b6db632ba076a3e9941be7de948d9a42a`.
- Application validation run `48317925306` passed npm ci, ESLint and TypeScript typecheck, and completed the production build successfully.
- Browser workflow `48317925375` failed before the build/tests because Ubuntu 26.04 was unsupported by Playwright 1.58.2. The workflow now uses Ubuntu 24.04; rerun `48318112037` is pending.
- No production database writes, real orders, deployment, merge, or changes to `main`.


## Browser workflow diagnosis and correction — 2026-12-09

- Checked browser workflow run [48318112037](https://github.com/rummon4443-cmyk/mm_bazaar_website/actions/runs/48318112037), triggered by commit `7be8a27b6db632ba076a3e9941be7de948d9a42a`.
- Runner correction worked: Ubuntu 24.04, locked npm install, pinned Playwright install, Chromium install, and Next.js production build all passed.
- Browser tests did not start. Playwright's `webServer` tried to serve `/cart/`, but the test server had no Supabase public URL/key and `proxy.ts` threw “Supabase is not configured”; Playwright timed out waiting for the server. This is test-environment configuration, not a failed browser assertion.
- Fixed in commit `b8c6b3f7c8b8a563f2b7818a8ce3c89af4de5371`: Playwright's isolated webServer now receives deliberately invalid non-production Supabase settings, allowing the session proxy to initialize without project secrets. The current smoke suite only exercises local UI and does not require live Supabase.
- Browser workflow rerun triggered by this fix is pending. Do not report browser tests as passing until the new run completes and its desktop/mobile projects are green.
- No production credentials, production DB, real orders, `main`, or live deployment were used or changed.

### Next task
1. Check the browser workflow run triggered by `b8c6b3f7c8b8a563f2b7818a8ce3c89af4de5371`; inspect and fix any actual test assertions/runtime issues.
2. Once smoke tests pass, expand coverage for homepage/category/search/wishlist/checkout validation and runtime sitemap XML without creating production orders.
