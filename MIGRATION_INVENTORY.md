# MM Bazaar — Migration Source Inventory

Date: 2026-12-09
Branch: `migration/nextjs`

This inventory records what is directly visible in the repository. It is not a substitute for inspecting the live database catalog or testing RLS.

## 1. Existing application and deployment

- Frontend: React 19, TypeScript, Vite 8, Tailwind CSS 4.
- UI assets/components live under `src/`; the main app is `src/App.tsx`.
- Current production hosting config: Firebase Hosting serves `dist/` and rewrites all paths to `/index.html`.
- Current CI: GitHub Actions deploys Firebase Hosting only on pushes to `main` (plus manual/scheduled workflow triggers). Do not change or trigger production deployment as part of migration.
- Existing PWA is configured through `vite-plugin-pwa`, with auto-update, manifest, Workbox runtime caching, and offline navigation fallback exclusions for product/category routes.
- Existing sitemap has 523 `<loc>` entries. The Vite SEO prerender script fetches active products/categories from Supabase at build time, writes crawlable HTML snapshots and replaces the sitemap.

## 2. Existing public URL conventions

Derived from `scripts/prerender-seo.mjs`:
- Home: `/`
- Category: `/category/{ascii-slug}/`
- Product: `/product/{URL-encoded-product-id}/{ascii-title-slug}/`
- Category slug normalization uses NFKD then removes all non-ASCII alphanumeric characters; a category name with no ASCII letters/digits may produce an empty slug and is skipped.
- Product slug is lowercased ASCII alphanumeric/hyphen and falls back to `item`.
- Existing canonical/site base in the prerender script is `https://mm-bazaar.web.app`.
- Preserve existing indexed URLs and trailing-slash behavior. Before route cutover, compare the 523 existing sitemap URLs against Next-generated URLs and implement tested redirects for any changed form.

## 3. Supabase client and configuration

- Existing browser service: `src/services/supabase.ts`.
- It uses Supabase REST/Auth endpoints directly via `fetch`, with a browser `localStorage` session key and manual refresh-token handling.
- The source contains a Supabase project URL and a publishable/anon browser key. These are public client credentials, not a service-role secret; still move configuration to clearly named public environment variables in Next.js.
- No service-role key was found in `.env.example` or the inspected browser service. Never add one to `NEXT_PUBLIC_*` or client components.
- `.env.example` contains placeholder variables `GEMINI_API_KEY` and `APP_URL`. The current browser service does not read these.
- The category-audit Edge Function reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` from server-side Deno secrets. It authenticates the caller and checks `admin_can_manage_products()` before service-role operations.

## 4. Tables referenced by the current website service

These names are directly referenced by PostgREST requests in `src/services/supabase.ts`; column-level availability and RLS must still be verified against the live database schema.

| Table | Current usage |
|---|---|
| `settings` | Global config and feature toggles stored in `data` rows |
| `categories` | Active category list and sort ordering |
| `banners` | Active homepage banners |
| `products` | Product catalog, stock, variants, pricing, ratings, category and SEO data |
| `coupons` | Active coupon lookup and validation display |
| `reviews` | Product review listing |
| `users` | Customer profile read/update |
| `chats` | Customer support chat metadata and unread state |
| `chat_messages` | Customer support messages |

Additional tables referenced by SQL migrations and/or the category-audit Edge Function:
- `product_category_reviews`
- `category_keywords`
- `category_aliases`
- `supplier_category_mappings`

The migrations also rely on the existing `private` schema and helper `private.can_manage_products()`. The category-audit Edge Function accesses `products`, `categories`, and `product_category_reviews`.

## 5. RPC/functions called by the website

Directly referenced by `src/services/supabase.ts`:
- `submit_review_atomic`
- `place_order_with_guest_token`
- `get_my_orders_safe`
- `get_guest_orders_with_token`
- `cancel_guest_order_with_token`
- `track_order_by_phone_and_code`
- `mmb_search_products`

Migration SQL / Edge Function references:
- `admin_can_manage_products`
- `resolve_product_category`
- `normalize_category_text`
- `capture_product_category_review` (trigger function)
- `private.can_manage_products`

Do not reimplement checkout/order RPC behavior until their actual SQL definitions, grants, validation rules, and RLS interactions are inspected.

## 6. Authentication and customer state

- Email/password sign-in uses Supabase Auth `/auth/v1/token?grant_type=password`.
- Sign-up uses `/auth/v1/signup`; the UI handles email-confirmation-required responses.
- Password reset uses `/auth/v1/recover`.
- Session tokens are currently stored in browser localStorage and refreshed manually.
- Customer profile, chat, order history, and guest-order access use the user access token or dedicated RPCs.
- Next.js migration must choose a supported SSR-safe session strategy and preserve customer sessions deliberately. Do not copy the current localStorage-only token implementation into Server Components.

## 7. Realtime

- The current client opens a Supabase Realtime WebSocket and subscribes to products, categories, banners, coupons, settings, and reviews.
- When signed in, it also subscribes to the current user's users/chats/chat_messages rows.
- The implementation has heartbeat and exponential reconnect logic.
- Realtime subscriptions should be moved into client-side hooks/components, not Server Components.

## 8. Data types and business behavior

Existing TypeScript contracts are in `src/types/store.ts`:
- Product includes price, old price, brand, description, category, stock, images/gallery, size/color variants, flash-sale state, rating and review count.
- Category and Banner include active/sort-order fields.
- Coupon supports percent/fixed discounts, max discount, minimum order, usage limits and expiry.
- OrderRecord includes status, total, delivery charge, payment method, customer and item details.
- UserProfile includes name, email, phone, address, loyalty points and blocked state.
- StoreSettings and FeatureToggles contain delivery, tax, payment method, offers, policy and feature flags.

The browser service delegates order placement to `place_order_with_guest_token`; the client sends item IDs/quantities/variants plus delivery/tax/payment/coupon inputs. Server-side price, stock, discount, shipping, and total validation are mandatory in the new architecture.

## 9. Category taxonomy SQL findings

The three checked-in migrations are additive taxonomy/category-audit migrations:
- `20261204150000_visual_category_audit.sql`: adds AI/category audit metadata to products and review table, adds an index, creates admin permission wrapper, category resolver, and review-capture trigger function.
- `20261204190000_expanded_product_taxonomy.sql`: renames a category, inserts additional product categories, updates category keywords/aliases, and adds taxonomy mappings.
- `20261204193000_gifts_hair_books_categories.sql`: adds Gifts & Occasions, Hair Care, Books & Learning and related aliases/keywords.
- These files do **not** define the complete base schema or provide a complete RLS policy inventory. They assume existing tables/functions/policies. Do not infer that RLS is correct merely because these migrations exist.

## 10. Edge Function behavior and security notes

File: `supabase/functions/audit-product-categories/index.ts`
- POST-only category audit endpoint with CORS preflight.
- Requires a Bearer token and checks the caller through `admin_can_manage_products()`.
- Uses service-role credentials only in the Deno function environment after authorization.
- Calls Gemini for independent image and text classification; only auto-assigns when both agree and both confidence scores meet 0.90.
- Conflicts/failures are marked for review. Batch size is capped at 10.
- Requires configured Gemini secret; do not silently port this into public client code.
- Review CORS allowed origins, image-fetch URL validation/SSRF protections, request limits, and auth behavior before exposing or changing this endpoint.

## 11. Known gaps before foundation/cutover

- Full live Supabase schema, constraints, indexes, grants, RLS policies and function definitions are not yet audited.
- Admin authorization model and role storage are not yet documented end-to-end.
- Checkout RPC implementation and payment verification logic are not yet inspected.
- Existing app routes/feature behavior still require a full UI interaction inventory.
- Existing sitemap URL list must be preserved and compared mechanically.
- No Next.js scaffold, install, build, lint, browser test, or deployment has been run yet.

## 12. Next implementation decision

Create the first Next.js foundation in a dedicated `next-app/` directory on `migration/nextjs`. This keeps the current Vite root and Firebase production workflow intact while the replacement is built and validated. Use an independent package manifest/lockfile for the nested app; do not alter the root Vite package scripts or lockfiles during this stage.

Initial foundation should be intentionally small:
- Next.js App Router + TypeScript
- Tailwind CSS 4 using the official Next integration
- ESLint and strict TypeScript configuration
- Server/browser Supabase client modules driven by environment variables
- Root layout and a minimal storefront shell
- No live checkout mutation or service-role access until the schema/RLS audit is complete
