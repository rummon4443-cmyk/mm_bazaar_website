# MM BAZAAR Next.js app

This is the isolated Next.js migration workspace. The existing Vite application remains at the repository root and continues to power the current Firebase deployment.

## Requirements

- Node.js 20.9 or newer
- npm

## Local development

```bash
cd next-app
npm install
cp .env.example .env.local
npm run dev
```

The homepage is currently a migration scaffold, not a replacement storefront. Supabase integration, catalog routes, customer flows, checkout, and SEO URL parity will be added in later milestones after their existing behavior and database permissions are verified.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

Do not deploy this app or change the root Firebase workflow until the migration acceptance gates in the repository's `MIGRATION_PLAN.md` have passed and cutover is explicitly approved.
