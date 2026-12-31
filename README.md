<img src="apps/web/app/icon.svg" alt="Collections Copilot logo: an open C with a tick running through it" width="88">

# Collections Copilot

**[Try the live demo](https://collection-copilot-two.vercel.app)** (sample data and scripted answers, no sign-up)

An AI copilot that helps a small business get paid. It finds late invoices, drafts the reminder emails with Claude, and answers questions about invoices and company documents, always quoting its source.

![Claude API](https://img.shields.io/badge/Claude_API-D97757?logo=claude&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Next.js 16](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white) ![React 19](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB) ![Fastify 5](https://img.shields.io/badge/Fastify_5-000000?logo=fastify&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![Stripe](https://img.shields.io/badge/Stripe-635BFF?logo=stripe&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white) ![MCP](https://img.shields.io/badge/MCP-444444?logo=modelcontextprotocol&logoColor=white)

![Adding an invoice, letting Claude draft the reminder, sending it, seeing it logged in HubSpot, then asking questions about the invoice and company documents](docs/demo.gif)

*Recorded with sample data. The Claude answers and the HubSpot note are real; waiting time is cut and the email was not really sent.*

One app with three AI tools for a small business:

- **Invoices:** drafts reminders for overdue invoices, imported from Stripe or QuickBooks or typed in by hand. A person approves each email, unless the company turns on automatic reminders in **Settings**: three before the due date and a final one after it. Open an invoice to ask about it, such as "When is the last day to pay?".
- **Leads (Lead Scout):** researches a company, scores it, and drafts a first email. A person approves it.
- **Ask (SOP Assistant):** answers staff questions from company documents and quotes the source.

```
Stripe webhook ----+
QuickBooks cron ---+-> Postgres (RLS) -> daily job -> Claude agent -> code checks -> person approves (or automatic reminders) -> Microsoft 365 -> HubSpot note
```

## Every feature, step by step

Recorded in the real app with sample customers. The Claude answers and Stripe test payments are real. Waiting time is cut, and no email was sent to the sample customers.

### Invoices: add, draft, approve, send

![Signing up, adding an invoice, an unclear amount being refused, Claude drafting the reminder, a person sending it, and the note in HubSpot](docs/invoices.gif)

### Payments: subscribe and get paid with Stripe

![Paying for a plan with a Stripe test card, then a customer invoice arriving from Stripe, being paid, and leaving the list](docs/payments.gif)

### Ask: answers from an invoice or a document

![Asking about an invoice and a company document, with quoted sources, and two questions the app declines to answer](docs/ask.gif)

### Leads: research a company

![Claude researching a company, listing facts with sources and a score, and drafting a first email](docs/leads.gif)

### Automatic reminders

![Turning on automatic reminders and choosing the days](docs/reminders.gif)

## A real email, delivered

Claude wrote this reminder, a person approved it in the app, and Resend delivered it. The invoice is a test one. HubSpot got a copy as a note on the contact.

<img src="docs/email-received.png" alt="The reminder open in Gmail on a phone. Subject: Friendly reminder, invoice HS-101 for $50.00" width="360">

## Tech stack

| Layer | Tools |
|---|---|
| **AI** | Claude Sonnet 5.6 through the Anthropic TypeScript SDK |
| **Retrieval (RAG)** | PostgreSQL full-text search, with quotes checked in code |
| **Frontend** | Next.js 16, React 19 server components and server actions, plain CSS |
| **Backend** | Next.js, Fastify 5 API, MCP server |
| **Database and auth** | Supabase: PostgreSQL, Auth, row-level security |
| **Payments, email and CRM** | Stripe subscriptions and invoices, Resend, HubSpot |
| **Testing** | Node test runner, Playwright, SQL security tests, AI evals |
| **Tooling** | TypeScript 6, Turborepo, GitHub Actions |

Code for QuickBooks, Microsoft 365, Apollo, Instantly and Sentry is included, but has not been run against live accounts.

### AI techniques

| Technique | How it is used |
|---|---|
| **RAG** | Finds the matching documents first, then Claude answers from those only |
| **Grounding check** | An answer is shown only if its quotes appear word for word in the source. Otherwise: "Your documents do not answer this" |
| **Tool-using agent** | Claude looks up the customer and searches the company's policies before it writes an email |
| **Web search** | Researches a company and cites a source for each fact |
| **Structured output** | Email drafts and document answers follow a JSON schema |
| **Guardrails** | Code checks amounts, links and wording. Claude gets one chance to fix a draft |
| **Prompt-injection defence** | Notes and documents are treated as data. Instructions hidden in them are ignored |
| **Human in the loop** | A person approves emails, unless the company turns on automatic reminders. Anything unusual always waits for a person |
| **Evals** | Test questions and drafts run against real Claude, and measure quality and cost |

### How a question is answered

```mermaid
flowchart LR
  Q[Question] --> S[Search company documents<br/>PostgreSQL full-text]
  S --> C[Claude answers<br/>and quotes the source]
  C --> V{Is every quote<br/>in the source?}
  V -- yes --> A[Show answer and source]
  V -- no --> N["Your documents do not answer this"]
```

## Run it (no accounts needed)

Needs Node 22.18 or later (24 for the MCP server). Run from this folder.

```bash
npm install
cp apps/web/.env.example apps/web/.env.local  # demo mode is on
npm run dev                                   # http://localhost:3000
```

Two optional services share the same packages:

```bash
cp apps/api/.env.example apps/api/.env && npm run api    # Fastify API on http://localhost:4000
cp apps/mcp/.env.example apps/mcp/.env                   # MCP server, started by Claude (below)
```

Try the API: `curl -X POST localhost:4000/ask -H "content-type: application/json" -d '{"question":"Who approves refunds?"}'`

Connect the MCP server to Claude Code from this folder: `claude mcp add documents -- npm run -s mcp`

## Tests

```bash
npm test                 # unit tests (node:test)
npm run check:rls        # every table has row-level security
npm run eval             # AI quality and cost; set ANTHROPIC_API_KEY to test real Claude
npm run typecheck        # run `npm run build` once first
(cd apps/web && npx playwright install chromium) && npm run test:e2e
npx supabase init && npx supabase start && npm run test:db   # needs Docker and psql
```

## Send yourself a real email

1. Sign up at resend.com with the inbox you want to use, and create an API key.
2. Put it in `apps/web/.env.local` as `RESEND_API_KEY=...`. Never commit it.
3. Run `npm run test:email -- you@example.com` with that same address.

The public demo still never sends anything.

## Where to find things in the code

| Feature | Where |
|---|---|
| TypeScript monorepo (Turborepo), Next.js, React, Node.js | `turbo.json`, `apps/web`, `packages/*` |
| Fastify API | `apps/api` |
| Directing AI coding agents | `CLAUDE.md`, `docs/parallel-agents.md` |
| Claude API: tools, structured output, agents, web search, retrieval | `packages/ai/src/` |
| Prospect research and lead scoring | `packages/ai/src/researcher.ts`, `packages/core/src/leads.ts` |
| Assistant that answers from SOPs | `packages/ai/src/answerer.ts`, `apps/web/app/ask` |
| MCP server | `apps/mcp/server.ts` |
| Quality and cost checks | `packages/ai/src/checks.ts`, `packages/ai/evals/run.ts` |
| Postgres on Supabase, migrations, row-level security | `supabase/` |
| Unit and end-to-end tests, CI | `packages/*/test`, `apps/web/e2e`, `.github/workflows/ci.yml` |
| Stripe, QuickBooks, Microsoft 365, CRM (HubSpot), outreach (Instantly), data vendor (Apollo) | `packages/integrations/src` |
| Automatic reminders with a schedule | `packages/core/src/schedule.ts`, `apps/web/app/settings`, `apps/web/app/api/cron/follow-ups` |
| Sign-up, sign-in and separate companies | `apps/web/app/signup`, `apps/web/lib/account-actions.ts`, `supabase/migrations/20260301000000_sign_up.sql` |
| Stripe subscriptions | `apps/web/app/billing`, `apps/web/app/api/webhooks/stripe` |
| Scheduled jobs that alert on failure | `apps/web/lib/cron.ts`, `apps/web/vercel.json` |
| Vercel, Sentry, production issues | `apps/web/instrumentation.ts`, `docs/runbook.md` |

Two simple choices on purpose: Vercel cron runs the scheduled jobs, and Postgres full-text search finds documents. With many more documents, pgvector would add search by meaning.

## Host the demo (free, no database)

1. Push this folder to a GitHub repository, including `package-lock.json`.
2. In Vercel, import it and set the root directory to `apps/web`.
3. Add one environment variable: `DEMO_MODE` = `1`. Deploy.

Each visitor gets sample data in their own browser. No real emails or AI calls are made. The scheduled jobs return 401 because no `CRON_SECRET` is set, which is expected.

To host the API too, import the repository a second time with root directory `apps/api` and `DEMO_MODE` = `1`.

## Go live with real data

Automatic reminders need the daily job, which Vercel runs at 13:00 UTC once `CRON_SECRET` is set. On your own computer nothing runs it, so nothing is sent.

1. **Supabase:** create a project, then `npx supabase link` and `npx supabase db push`. People create their own account and company at `/signup`; each new company starts empty, with four standard policies. To keep strangers out, turn off new sign-ups in Supabase under Authentication. To confirm emails for people outside your Supabase team, set up custom SMTP there and set the Site URL to your web address.
2. **Vercel:** import the repository with root directory `apps/web`. Add the variables from `.env.example` and leave `DEMO_MODE` out.
3. **Sentry:** set `NEXT_PUBLIC_SENTRY_DSN` and add an alert for the two cron monitors.
4. **Stripe:** send `invoice.*` events to `/api/webhooks/stripe`. Set `STRIPE_ORG_ID` to your `orgs` id.
5. **QuickBooks:** add an `integration_tokens` row with provider `quickbooks`, your realm ID as `account_id`, and a refresh token.
6. **Microsoft 365:** register an app with the `Mail.Send` application permission, limited to the sender mailbox.
7. **HubSpot (optional):** a token that can read contacts and write notes.
8. **Lead Scout:** set `OUTREACH_FOOTER` to your business name and postal address. Apollo and Instantly are optional. With Instantly, the campaign's own subject line is used, and its body should be `{{personalization}}`. Check the cold-email rules where your contacts live before you send.
9. **Subscriptions (optional):** create a recurring price in Stripe, set `STRIPE_PRICE_ID` and `APP_URL`, turn on the customer portal, and send `customer.subscription.*` events to the webhook.

Use test or sandbox accounts first.

## License

[MIT](LICENSE)
