# Cloudflare deployment investigation

Last updated: 2026-12-09

## Goal

Evaluate a zero-cost deployment target for the Next.js migration without changing the current Firebase production website or the `main` branch.

## Current application

- Next.js 16.5.1 App Router, React 19.3.1.
- Application root: `next-app/`.
- Uses Next.js Server Components, Server Actions, Route Handlers, Supabase SSR cookies, and `proxy.ts`.
- Current production address: `https://mm-bazaar.web.app/`.
- Existing Firebase Hosting serves the root Vite build from `dist/`; it is not a Node.js server.

## Current Cloudflare recommendation

Cloudflare's current Next.js guide recommends **vinext** for new Cloudflare Workers deployments. The guide describes vinext as a Vite plugin that reimplements the Next.js API surface. It is explicitly in beta and Cloudflare requires running `npx vinext check` and reviewing compatibility before production adoption.

Official guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

Cloudflare lists App Router, React Server Components, Server Actions, SSR, Route Handlers and `proxy.ts` among supported features, but support is not a substitute for checking this repository's actual imports and exercising the application.

The compatibility check is isolated in `.github/workflows/cloudflare-compat-check.yml`. It runs against the migration branch only. It does not install a deployment adapter into the app, change the existing Next.js scripts, or deploy anything.

## Free-plan constraints to verify

Cloudflare Workers Free currently documents:
- 100,000 requests per day.
- 10 ms CPU time per request.
- 128 MB memory.
- 64 MiB uncompressed Worker size.
- 20,000 static asset files per Worker version.

Official limits: https://developers.cloudflare.com/workers/platform/limits/

These are hard platform constraints. Supabase round trips, SSR and Server Actions must be profiled under realistic traffic; a free plan must not be assumed adequate without tests.

## Critical hostname limitation

`mm-bazaar.web.app` is a Google/Firebase-managed subdomain. MM Bazaar does not control the `web.app` parent DNS zone, so it cannot simply be added as a Cloudflare Worker custom domain or pointed at a Worker by changing DNS records.

A Cloudflare Worker can first be tested on a separate `*.workers.dev` address. Keeping the exact `mm-bazaar.web.app` hostname while serving a dynamic Next.js Worker would require a supported proxy/rewrite path controlled by Firebase/Google, or moving to a hostname whose DNS the project controls. Firebase Hosting rewrites to server runtimes may require a billing-enabled Firebase/Google Cloud plan. Do not promise same-hostname cutover until a genuinely free and supported routing path is demonstrated.

## Safety gates

Do not:
- modify `main`, `firebase.json`, or the existing Firebase Hosting workflow as part of this investigation;
- add Cloudflare credentials or secrets to source control;
- apply any Supabase SQL migration or alter production data;
- enable billing or paid services;
- deploy to production or change the live hostname without explicit approval.

## Next steps

1. Run the automated vinext compatibility check and inspect every reported unsupported API/import.
2. If the check is acceptable, create an isolated Cloudflare preview configuration on a new branch and test a `workers.dev` preview only.
3. Add non-secret public Supabase configuration and server-only required secrets through Cloudflare's secret/variable interface, never committed files.
4. Run desktop/mobile browser acceptance against the preview, including Auth, cart, product pages, search, support, account, tracking and sitemap.
5. Verify Workers Free CPU/request/bundle limits and inspect logs.
6. Separately solve the `web.app` hostname constraint before planning any production cutover.

## Status

- Compatibility workflow: added, result pending.
- Cloudflare account access/credentials: not available through this repository connection.
- Worker preview: not deployed.
- Existing Firebase site: untouched.
- Production cutover: not performed.
