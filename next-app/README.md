# MM BAZAAR Next.js app

This is the isolated Next.js migration workspace. The existing Vite application remains at the repository root and continues to power the current Firebase deployment.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

## Local development

```bash
cd next-app
npm install
cp .env.example .env.local
```

Set these public environment variables in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Then run:

```bash
npm run dev
```

## Implemented migration routes

- `/`: read-only home catalog, categories, and latest products.
- `/category/{slug}/`: read-only category listing.
- `/product/{id}/{slug}/`: product detail and add-to-cart.
- `/search/?q={query}`: product title/brand search.
- `/cart/`: local cart using the legacy `mmb_web_cart_v1` storage key.
- `/track-order/`: guest order tracking by verified Bangladesh phone number and order-code prefix through the existing limited-result RPC.
- `/login/`: email/password login, registration, and password-reset email.
- `/auth/callback`: Supabase PKCE code exchange.
- `/reset-password/`: authenticated password update.
- `/account/`: server-verified account, RLS-scoped profile editing, and recent order history via `get_my_orders_safe()`.
- `/sitemap.xml` and `/robots.txt`: dynamic metadata routes.

## Supabase Auth configuration

In the Supabase project's Authentication URL configuration, add the deployed Next.js origin plus `/auth/callback` to the allowed redirect URLs. Add the local development callback (for example `http://localhost:3000/auth/callback`) while testing locally. Do not add service-role credentials to this app.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

The current migration branch has not yet had a successful install/build/test run. The npm lockfile is still pending. The branch validation workflow now generates and commits `package-lock.json` after a successful install, then verifies it with `npm ci`; if install fails, it records redacted diagnostics on this branch.

## Not yet migrated

Checkout/order creation, coupon validation at checkout, guest order cancellation, wishlist, review submission, support chat, PWA behavior, and production deployment are not yet implemented in this Next.js workspace. Public review display and guest order tracking are implemented.

A proposed SQL migration restricts direct execution of the guest-order cancellation helper. It is committed only to this branch and has **not** been applied to the live Supabase database.

Do not deploy this app or change the root Firebase workflow until the migration acceptance gates in the repository's `MIGRATION_PLAN.md` have passed and cutover is explicitly approved.
