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


## 13. Live Supabase project inspection (read-only)

Inspected the connected Supabase project using read-only project/schema/metadata queries on 2026-12-09. No SQL writes, migrations, or configuration changes were made.

- Project: `mm-bazaar`
- Project ref: `xayxwilczioscmldqxxj`
- Region: `ap-southeast-1`
- Status at inspection: `ACTIVE_HEALTHY`
- Public schema: 24 tables were returned by the schema inventory. All 24 report RLS enabled.
- Public RLS policies: 50 policies found in `pg_policies`.
- Public SELECT policies exist for storefront-facing `banners`, `bundles`, `categories`, `coupons`, `products`, `reviews`, and `settings`.
- Customer-scoped policies include own-row access for `users`, `chats`, `chat_messages`, and own-order SELECT on `orders`; administrative policies rely on private role-check helpers.
- `orders` direct SELECT is scoped to the authenticated owner or order manager; guest order access is handled through token RPCs.
- Database migration history contains 46 applied migration records, while this repository currently contains only 3 SQL migration files. The repo is therefore not a complete replayable history of the live database. Do not bootstrap a new database or introduce Drizzle migrations from the checked-in SQL folder alone. First export/reconstruct the authoritative schema and migration history into version control.

### Live security-advisor findings (warnings, not all confirmed vulnerabilities)

Supabase security advisor returned these warning categories:
- Public/anon can execute 10 `SECURITY DEFINER` functions.
- Authenticated users can execute 23 `SECURITY DEFINER` functions.
- Anonymous-access-related policy warning affecting 25 resources.
- Leaked password protection is disabled.
- `pg_net` extension is installed in `public`.
- `public.mmb_normalize_search` has a mutable search_path.

Several admin RPCs include internal role checks and should not be labelled exploitable from the advisor warning alone. However, a concrete exposure was identified:

**High-priority order-cancellation risk:** `public.cancel_order_atomic(text)` is `SECURITY DEFINER` and executable by `anon` as well as `authenticated`. Its body checks ownership for non-guest orders, but for rows whose `user_id = 'guest'` that ownership condition is skipped; it does not validate the guest access token. The intended wrapper `cancel_guest_order_with_token(text,text)` does validate the token before calling it. Direct public execution of the lower-level function can therefore bypass the wrapper's guest-token check if a caller knows a guest order ID. This must be reviewed and fixed in the live database by restricting direct EXECUTE or adding equivalent authorization inside the lower-level function. **No live change was made** because this migration task is not authorization to alter production database permissions/functions.

Other observations:
- `place_order_atomic` and `place_order_with_guest_token` are publicly executable to support guest checkout; their SQL performs server-side validation and recalculates product prices, stock, coupons, delivery and totals. Preserve this trusted database behavior rather than trusting client totals.
- `get_guest_orders_with_token` verifies a 64-character guest token and compares its SHA-256 hash before returning guest order data.
- `track_order_by_phone_and_code` requires a valid Bangladesh phone number and at least 12 normalized order-code characters.
- `get_my_orders_safe` returns no rows when `auth.uid()` is null and filters by the authenticated user.
- Admin functions such as `admin_get_orders` and `admin_update_order_status` have internal `private.can_manage_orders()` checks; verify helper implementation/grants and test anon/authenticated behavior before porting any admin actions.
- Role helpers inspected: `private.can_manage_orders()` permits admin or manager/order_manager staff; `private.can_manage_products()` permits admin or manager/product_manager; `private.can_manage_chats()` permits admin or manager/order_manager. Helpers are SECURITY DEFINER with explicit search_path.

### Migration architecture consequence

The Next.js app must use the existing Supabase database as the source of truth, initially read-only for catalog. Keep privileged order/admin mutations behind the existing audited RPCs until function grants and authorization are resolved. Do not add a service-role client to the website runtime. A future Drizzle adoption requires a complete schema snapshot and a baseline strategy that does not reapply the 46 already-applied migrations.


### Public column-level privileges verified

A read-only query of `information_schema.column_privileges` confirmed that the `anon` role has SELECT access only to the storefront-safe product fields:
`id`, `title`, `price`, `old_price`, `brand`, `description`, `category_id`, `stock`, `image_url`, `image_gallery`, `sizes`, `colors`, `variant_stock`, `is_flash_sale`, `flash_ends_at`, `avg_rating`, `review_count`, `is_active`, `created_at`, and `category_review_status`.
The anon role does not have SELECT on sensitive product columns such as `purchase_price`, `supplier_id`, `supplier_product_id`, or internal category-AI audit fields. The Next.js catalog queries explicitly select the public allowlist; never replace them with `select("*")`.

The anon role has SELECT column grants on `settings` and `users`, but the row-level policies still determine which rows can be read. In particular, customer profile access remains RLS-scoped; do not treat a column grant as permission to read all customer rows.


The complete public-schema table inventory returned by the live project inspection is:
`users`, `staff`, `suppliers`, `categories`, `products`, `banners`, `coupons`, `bundles`, `orders`, `reviews`, `chats`, `chat_messages`, `expenses`, `activity_logs`, `settings`, `guest_order_access`, `supplier_category_mappings`, `category_aliases`, `category_keywords`, `product_category_reviews`, `resellhat_sync_runs`, `resellhat_sync_events`, `order_supplier_fulfillment`, and `supplier_product_image_sources`.


### Additional customer-auth findings (read-only verification, 2026-12-09)

- `auth.users` has an `AFTER INSERT` trigger named `on_auth_user_created`, which calls `public.handle_new_auth_user()`.
- `handle_new_auth_user()` is SECURITY DEFINER with `search_path = public` and inserts the new Auth user's id, email, metadata name, metadata phone, and role `customer` into `public.users`. It uses `ON CONFLICT (id) DO NOTHING`.
- The `public.users` table has three relevant RLS policies:
  - `users_insert_own_or_admin`: authenticated users may insert their own id only with role `customer`, or an admin may insert.
  - `users_own_or_admin`: SELECT is limited to the current user's row or staff permitted by `private.can_manage_users()`.
  - `users_update_own_or_admin`: UPDATE is limited to the current user's row or staff permitted by `private.can_manage_users()`.
- The Next.js signup form sends `name` and `phone` in Auth user metadata, matching the existing trigger contract. Account profile writes are performed through the cookie-authenticated Supabase server client and are still subject to the live RLS policy.
- The generated `get_my_orders_safe()` RPC returns only the current user's safe order rows (its live definition was already inspected during the earlier audit). The Next.js account page uses this RPC rather than querying `orders` directly.
- Do not query customer profile or order tables with the anonymous public catalog client.


### Guest order tracking RPC verified (read-only, 2026-12-09)

- `public.track_order_by_phone_and_code(text,text)` is SECURITY DEFINER, executable by anon/authenticated, and uses `search_path = public, pg_temp`.
- It normalizes the phone and requires the Bangladesh pattern `01[3-9][0-9]{8}`.
- It normalizes the order code and requires 12–32 alphanumeric characters.
- It matches the order by normalized phone plus an order-id prefix and returns at most one row.
- Returned item JSON strips `purchasePrice`, `supplierId`, `purchase_price`, and `supplier_id` fields before returning.
- The Next.js guest tracking page calls this existing RPC only; it does not query the `orders` table or expose cancellation.
- The function returns `courier_info` as stored. The current Next.js UI displays only the `service` and `trackingId` fields when present.


### Product review access audited (read-only, 2026-12-09)

- `public.reviews` has a public SELECT policy (`public_read_reviews`) and anon SELECT table/column grants for the public review fields.
- The Next.js product detail page reads only `id,user_name,rating,text,reply,created_at`, newest first, with a 20-row limit.
- `public.submit_review_atomic(text,text,numeric,text)` is SECURITY DEFINER but only executable by authenticated users (anon EXECUTE is false). It checks that the caller is logged in and prevents a second review by the same user for the same product.
- The existing function does not validate rating bounds or review text length. Therefore the Next.js migration currently displays public reviews but deliberately does not expose review submission until the RPC validation contract is hardened and tested.


### Wishlist and customer support follow-up (read-only audit + branch implementation, 2026-12-09)

- Legacy wishlist storage key is `mmb_web_wishlist_v1`; Vite stores an array of product IDs in localStorage. Next.js now preserves this exact key and local-only persistence.
- Legacy customer support is authenticated and uses `chats` keyed by the user's ID plus `chat_messages` rows. The Next.js `/support/` route now uses the SSR cookie session and server actions rather than browser localStorage tokens.
- Read-only live RLS query returned:
  - `chats_own_or_admin`: authenticated ALL; row condition is `id = auth.uid()::text OR private.can_manage_chats()`, also used as WITH CHECK.
  - `chat_msgs_own_or_admin`: authenticated ALL; row condition is `chat_id = auth.uid()::text OR private.can_manage_chats()`, also used as WITH CHECK.
- Next.js chat actions derive the user ID from verified claims, use that ID as chat `id`, `user_id`, message `chat_id`, and `sender_id`, and do not accept a client-provided user ID.
- No service-role credential, RLS policy change, production database write, or chat data migration was performed.
- Integration test with a real authenticated account and admin reply/realtime behavior remains pending.


### Checkout RPC contract verified read-only (2026-12-09)

The live definitions of `place_order_with_guest_token` (two overloads) and `place_order_atomic` were inspected with `pg_get_functiondef` and privilege checks. Both wrapper overloads are executable by anon/authenticated. The no-wallet wrapper calls the atomic function, then for guests generates 32 random bytes, returns the hex token, and inserts only its SHA-256 hash in `guest_order_access`.

The atomic function performs server-side checks for:
- non-empty order with at most 100 item lines;
- customer name, Bangladesh phone format, address length, note length, and delivery zone;
- maintenance mode and guest checkout feature toggle;
- authenticated customer profile existence and blocked status;
- currently enabled COD/bKash/Nagad method and required online-payment TrxID;
- item quantities 1–100, active product, aggregate stock and selected variant stock;
- coupon active/expiry/usage/minimum order/value/max discount;
- live product price, configured delivery fee/free-delivery threshold, tax, and minimum order.

It recalculates all totals and updates product/coupon stock/usage and inserts the order inside the database function transaction. The client-supplied delivery charge and tax arguments are not used as authoritative totals. The wallet overload is a compatibility shim and deliberately ignores the wallet value.

Next.js now calls the wrapper from a server action with the cookie-aware Supabase client. It sends product IDs, quantities and selected variants only; no client price/total is passed. No production order was created during this audit or implementation. Payment gateway transaction verification remains outside this RPC contract and must not be implied by simply collecting a TrxID.

### Sitemap parity comparison (read-only, 2026-12-09)

- Legacy checked-in `public/sitemap.xml`: 523 unique URLs.
- Live catalog snapshot: 511 active-or-null products and 33 active-or-null categories.
- Dynamic sitemap before fix: 534 URLs; 520 intersected with legacy, 3 legacy categories were missing because of the minimum-3-products rule, and 14 current product URLs were new relative to the old snapshot.
- A 523-entry JSON snapshot is committed at `next-app/lib/storefront/legacy-sitemap-urls.json`; dynamic sitemap unions it with the current product/category set. The expected union is 537 unique URLs, preserving all 523 old URLs and adding 14 new URLs at snapshot time. Final emitted XML still needs runtime verification.
