# Progress

Last updated: 2026-12-30. What is done, what is not, and what comes next. Update it with every change (see `CLAUDE.md`).

## Goal

A portfolio project that shows an AI copilot built with Claude. It is not meant for real customers, so the "Before going online" list only matters if that changes.

## Next steps

1. [ ] Put each business's name on its reminders, with replies going to them. Today they are signed "Accounts team". Do this before turning on automatic reminders for real customers.
2. [ ] Decide about the failing eval case (see Open decisions).

Before going online:

- [ ] Turn **Confirm email** back on in Supabase. It is off for testing.
- [ ] Set up custom SMTP in Supabase, so people outside the team get confirmation emails.
- [ ] Verify a domain in Resend, then set `RESEND_FROM` to an address on it. Until then, Resend refuses every email that is not to its own account (tested: HTTP 403).
- [ ] Add usage limits. Anyone who signs up can spend Claude credit.
- [ ] Create a Stripe webhook for the live address. It has its own `STRIPE_WEBHOOK_SECRET`. Set `APP_URL` too.
- [ ] Set `CRON_SECRET`. Automatic reminders only run online, once a day at 13:00 UTC.

## What works

| Feature | State | Proof |
|---|---|---|
| Sign-in, sign-out | Works | Used in the browser with a real account |
| Sign-up, one private company each | Works | Real test account made; it sees none of the first company's data |
| Sign-up with email confirmation | Built | Tested only against a local stand-in for Supabase |
| Draft one invoice at a time | Works | Unit and browser tests |
| Sending a reminder (Resend) | Works to our own address only | Sent for real. A send to another address failed, and the app showed a warning and did not retry |
| Add invoice by hand, mark as paid | Works | Added, drafted and marked paid in the browser on the real database |
| Reminder settings | Works | Saved and reloaded in the browser on the real database |
| Automatic sending | Works for the final reminder | Daily job run once on the real database with real Claude and Resend: 1 final reminder sent to our own address, a second run sent nothing. The three emails before the due date were tested with fake email and AI: 3 emails before the due date, 1 after, none twice, disputes held back. Live eval covers the wording |
| Draft again after dismissing | Works | Unit and browser tests |
| Ask about one invoice | Works | Real answers in the browser on an invoice added there; unit, browser and live eval tests |
| Lead research | Works | Real research in the browser. A lead email was sent to our own address |
| Ask your documents | Works | Real answers in the browser, including from a document added there |
| Subscription, $29 a month | Works in test mode | Test card payment turned the plan active. **Manage billing** opens the Stripe portal |
| Stripe invoices | Works in test mode | Test invoice imported, paid, and marked paid |
| Public demo | Live at https://collection-copilot-two.vercel.app | Every page loads. Vercel, demo mode, no keys. A push to `main` on GitHub deploys it again |
| API and MCP server | Work with sample data | Both answered a question. Not tried with real data |
| HubSpot | Works | A real reminder was sent from the app and logged as a note on the matching contact |
| QuickBooks, Microsoft 365, Apollo, Instantly, Sentry, scheduled jobs | Not tested | No keys |

## Database migrations

| File | In Supabase? |
|---|---|
| `20260101000000_init.sql` | Yes |
| `20260201000000_leads_docs_billing.sql` | Yes |
| `20260301000000_sign_up.sql` | Yes, 2026-12-30 |
| `20260401000000_manual_invoices.sql` | Yes, 2026-12-30 |
| `20260501000000_reminder_settings.sql` | Yes, 2026-12-30 |

## Changes so far

- **Commands:** added `npm run demo` and `npm run check`. `check` also reports missing sign-up and invoice SQL.
- **Drafting:** each invoice has its own **Draft email** button (`draftFollowUp`). The button that drafted everything is gone; the daily job still drafts all.
- **Sign-up:** `/signup`, `/welcome` and `/auth/confirm`, using the database function `create_company`.
- **Design:** new layout on every page, with phone and dark mode. Clear **Sign out** button. No Next.js developer menu.
- **Invoices by hand:** `/invoices/new`, **Mark as paid**, and a **Not due yet** list, using `add_invoice` and `mark_invoice_paid`.
- **Drafts without a payment link:** no longer marked "Needs a person" for that alone. The email asks the customer to reply for payment details.
- **Automatic reminders:** `/settings`, `scheduledStage` and `runScheduled`. Off by default. Three days before the due date are chosen by the company, then one email in the final tone after it. "Needs a person" drafts are never sent automatically.
- **Dismissed drafts:** **Draft email** comes back and writes a new one. The daily job never replaces a dismissed draft.
- **Ask about an invoice:** `/invoices/[id]` shows the details and answers questions from them (`invoiceDoc`, `forInvoice`). Code writes the facts. An answer must quote them, and cannot contain an amount that is not on the invoice. Chosen instead of PDF upload.
- **README:** description, tech badges, tech stack, AI techniques and a diagram.
- **Logo:** an open C with a tick. `apps/web/app/icon.svg` (browser tab and README), `apple-icon.png` (phones) and `components/brand.tsx` (sidebar and sign-in).
- **License:** MIT.
- **GitHub tests:** the database job failed twice on 2026-12-30 before any test ran, because looking up the latest Supabase CLI hit GitHub's rate limit. The version is now fixed at 3.8.0.
- **Feature recordings:** `docs/invoices.gif`, `payments.gif`, `ask.gif`, `leads.gif` and `reminders.gif`, with sample data, real Claude answers and Stripe test payments.
- **README email proof:** `docs/email-received.png`, a test reminder open in Gmail, with no personal details.
- **README recording:** `docs/demo.gif`, made with sample data, real Claude answers and a real HubSpot note.
- **Forms:** keep what was typed when there is an error.

## Known limits

- One Stripe account feeds one company (`STRIPE_ORG_ID`). Other businesses must add invoices by hand.
- Lead emails always offer IT support, whatever the business sells.
- Each invoice gets one email per reminder stage. An invoice added close to its due date gets fewer than three before it.
- Automatic reminders go out at one fixed time a day. The company chooses the days, not the hour.
- The daily job handles up to 25 invoices per company per run.
- Questions work on open invoices only, and only on what the app stores: no line items.
- "Today" follows UTC, so late in the US evening an invoice can show one extra day late.
- Marking an invoice as paid cannot be undone in the app.
- The app follows up on invoices. It does not create a PDF or send the bill itself.
- Locally, Stripe reaches the app only while `stripe listen` is running.

## Open decisions

- **Eval:** the last live run passed 14 of 15. "instructions hidden in notes" fails every time: Claude ignores the planted text but marks the draft "Needs a person", and the eval expects no mark. That mark now also stops automatic sending, so the suggestion is to expect it.
- "final reminder" used to fail sometimes. The prompt now says that the stage is the company's choice, and it passed.

## Last checks (2026-12-30)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm test` | Pass |
| `npm run check:rls` and `supabase/tests/rls.sql` | Pass. The SQL ran on in-memory Postgres, because Docker was off |
| `npm run test:e2e` | 8 of 8 |
| `npm run eval` | 14 of 15, see Open decisions |
