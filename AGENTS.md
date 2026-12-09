# Repository-wide instructions for AI coding agents

Before doing any work, read:
1. [AI_HANDOFF.md](./AI_HANDOFF.md)
2. [MIGRATION_PLAN.md](./MIGRATION_PLAN.md)
3. [MIGRATION_STATUS.md](./MIGRATION_STATUS.md)

The active project is the MM Bazaar website migration from React + Vite to Next.js. All migration work must target the `migration/nextjs` branch. Keep `main` and the live Firebase deployment unchanged until the user explicitly approves cutover.

Treat `MIGRATION_STATUS.md` as the persistent task ledger and update it after each meaningful milestone. Verify the current branch head and source files before continuing; chat history is not the source of truth.

Do not expose secrets, weaken Supabase RLS, trust client-side checkout totals, run destructive production database operations, or claim tests/deployments succeeded without evidence. Preserve existing SEO URLs and the current Vite implementation until the Next.js replacement is validated.

Communicate progress to the user in Bengali. Be precise about completed work, unverified assumptions, test results, and the next task.
