# Rules for coding agents

Read this before changing code.

Current state and next steps: @progress.md

- `packages/core` holds business rules and has no dependencies. `packages/ai` holds the Claude agent. `packages/integrations` holds vendor APIs. `packages/db` searches documents for services outside the web app. `apps/web` (Next.js), `apps/api` (Fastify) and `apps/mcp` wire them together.
- Run `npm test`, `npm run check:rls`, `npm run eval` and `npm run typecheck` before you say a task is done. Paste the output.
- Every behaviour change needs a test. Every client-facing change also needs a Playwright test.
- Never skip, delete or loosen a test, check or eval to get a green build. If one looks wrong, stop and say why.
- Database changes go in a new file in `supabase/migrations`. Never edit a migration that has shipped. Every new table enables row-level security, and `supabase/tests/rls.sql` proves its rules.
- `adminClient()` skips row-level security. Use it only in jobs and webhooks, and filter by organisation.
- Email goes out only through `approveDraft` and `sendLead`, after a person approves it. The one exception: `runScheduled` sends invoice reminders for a company that turned on automatic reminders in Settings. It is off by default and never sends a draft marked `needsHuman`.
- Claude finds facts and writes text. Code decides scores, amounts and whether a source is real.
- Do not retry a write that could repeat an action.
- Never put secrets or customer data in code, logs or tests.
- After every change, update `progress.md`: what is done, how it was proved, what is left, and which migrations have run. Mark something as working only if you ran it. Keep it short, with no secrets or customer data.
