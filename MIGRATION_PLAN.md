# MM Bazaar Next.js Migration

## Migration branch
- Branch: `migration/nextjs`
- Base: `main`
- Strategy: parallel migration; keep the existing Firebase/Vite production site untouched until the replacement passes acceptance tests.

## Current baseline
- React 19 + Vite 8 + TypeScript + Tailwind CSS 4.
- Supabase is currently accessed through a custom REST service.
- Firebase Hosting is the current deployment target.
- Existing SEO prerendering and a 523-URL sitemap must be audited before URL changes.
- Existing shopping, account, order, coupon, wishlist, support, and PWA features must be inventoried and preserved.

## Target architecture
- Next.js App Router + TypeScript.
- Tailwind CSS 4 + shadcn/ui.
- Server Components by default; Client Components only for interactive UI.
- Supabase PostgreSQL, Auth, and Storage retained initially.
- Supabase JS with generated database types for typed data access; preserve existing RLS and RPC behavior.
- Drizzle ORM is deferred. The live database has 46 applied migration records but only 3 SQL files in this repository, so introducing a second migration system before reconstructing a complete baseline would create drift risk.
- Server Actions for trusted mutations; Route Handlers for webhooks and external API endpoints.
- Cloudflare deployment is the target, subject to compatibility tests for the selected Next.js adapter/runtime.
- GitHub Actions for typecheck, lint, build, and automated tests.

## Non-negotiable migration safeguards
1. Do not modify `main` or the live Firebase deployment during migration.
2. Do not expose Supabase service-role credentials in browser code.
3. Do not weaken or bypass existing Row Level Security policies.
4. Never trust client-submitted product prices, discounts, shipping fees, or order totals.
5. Preserve existing public product/category URLs or provide verified permanent redirects.
6. Do not migrate or rewrite production data until schema, backup, and rollback plans are reviewed.
7. Do not enable paid services or billing-dependent products as part of the zero-budget baseline.

## Work sequence
1. Baseline inventory: routes, features, assets, database tables, RLS, environment variables, SEO URLs.
2. Foundation: Next.js project configuration, scripts, lint/typecheck, design system, typed Supabase public/server/browser clients and cookie session refresh.
3. Read-only data integration: products, categories, product detail pages, metadata, sitemap parity and route tests.
4. Customer flows: authentication, cart, wishlist, account, orders.
5. Trusted commerce mutations: checkout, coupons, order creation, payment integration.
6. PWA, performance, accessibility, observability, and deployment.
7. Playwright acceptance tests and production cutover plan.

## Acceptance gates
- Existing production site remains available throughout migration.
- TypeScript, lint, and production build pass.
- Core shopping journey passes browser tests.
- RLS and authorization tests prove customer data isolation.
- Product prices and order totals are calculated/validated server-side.
- Existing indexed URLs resolve correctly.
- Cloudflare runtime compatibility is verified before selecting the final deployment adapter.
- Cutover occurs only after explicit review and approval.

## First implementation note
The current repository has both `package-lock.json` and `bun.lock`. Choose one package manager for the Next.js migration and regenerate its lockfile in a real install/build environment; do not hand-edit lockfiles.


## Updated implementation state (2026-12-09)
- Initial isolated Next.js workspace is in `next-app/`; root Vite/Firebase app remains intact.
- Read-only homepage, category and product detail routes plus dynamic sitemap/robots metadata have been added.
- Live Supabase schema and RLS metadata are recorded in `MIGRATION_INVENTORY.md`.
- Build/lint/typecheck are not yet verified. A reproducible `next-app/package-lock.json` still needs to be generated.
- Production Supabase security review identified a potential guest-order cancellation authorization bypass in directly executable `public.cancel_order_atomic(text)`. No production DB changes have been made; remediation requires explicit approval.
- Next work: run real install/build/CI, verify route/sitemap parity, then continue customer flows. Do not begin checkout mutation migration until the production RPC authorization finding is resolved or explicitly accepted.


## Current implementation checkpoint (2026-12-09)

The Next.js workspace now has a committed npm lockfile and GitHub Actions validation. Latest verified app code commit at this checkpoint: `a4c884adafc7c71ca633b0f899afd37f159816e2`. Actions run `48316326035` passed `npm ci`, ESLint, TypeScript typecheck and Next.js production build.

Implemented in `next-app/`:
- Read-only storefront home, category, product detail, title/brand search, safe public review display, SEO metadata, robots and dynamic sitemap.
- Cookie-based Supabase Auth, account/profile, own order history, local cart with legacy storage compatibility, wishlist with legacy storage compatibility.
- Authenticated support chat through server actions and existing own-user RLS policies.
- Checkout/order creation through the audited `place_order_with_guest_token` RPC, guest access-token persistence, guest token-protected order history, and phone/order-code tracking.
- PWA manifest, icon assets, install prompt/iOS guide, service worker and offline fallback.
- Existing 523 legacy sitemap URLs are preserved in a committed JSON snapshot and unioned with current dynamic entries.

Still required before calling migration complete:
1. Playwright/browser acceptance tests across desktop/mobile, auth, cart, wishlist, support, checkout and order tracking.
2. Non-production Supabase integration tests for Auth/RLS, guest token lifecycle, checkout stock/coupon concurrency and chat isolation.
3. Verify actual emitted sitemap XML at runtime and canonical/redirect behavior for all legacy URLs.
4. Safe review submission requires hardening the live RPC's rating/text validation. Guest cancellation remains disabled pending separate approved remediation of the direct `cancel_order_atomic` permission bypass.
5. Payment gateway verification/webhooks, refund/return lifecycle and other legacy business flows must be audited before implementation.
6. Full visual parity/accessibility/performance audit, Cloudflare/Next runtime compatibility proof, cost review, backup/rollback plan and explicit production cutover approval.

The PWA service worker currently caches only same-origin static assets. It does not cache HTML, API responses or authenticated customer data. Offline browsing of dynamic product/category pages is not supported yet.

No live deployment, production database mutation, or `main` branch change has occurred. Continue using `MIGRATION_STATUS.md` as the detailed task ledger.


## Browser test strategy update (2026-12-09)

A dedicated Playwright workflow now runs the production build and browser smoke tests on desktop Chromium and Pixel 7 mobile Chromium. The initial suite is intentionally database-independent and covers cart storage compatibility, cart interactions, login recovery UI, PWA manifest, and service-worker registration. It does not replace the required non-production Supabase integration suite or full storefront visual/functional acceptance. See `MIGRATION_STATUS.md` for the exact current test coverage and next steps.
