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
