# Runbook

| Signal | Look first | Usual fix |
|---|---|---|
| Sentry: `follow-ups` failed | The errors inside the AggregateError name each invoice | Draft failed checks: reproduce it as an eval case, then fix the prompt |
| Sentry: `follow-ups` missed | Vercel, Cron Jobs | Check that `CRON_SECRET` is set and the deployment succeeded |
| Sentry: `quickbooks` failed with HTTP 400 | `integration_tokens.updated_at` | The refresh token expired: reconnect QuickBooks |
| Stripe webhook errors | Stripe dashboard, event deliveries | Fix the cause, then resend the event. Replays are safe |
| A company says an automatic reminder did not go out | The draft on its Invoices page | "Needs a person" drafts and customers without an email wait on purpose. Otherwise check the `follow-ups` job |
| Dashboard shows "Check these emails" | Sent Items for the sender mailbox | If it was not sent, contact the customer by hand |

If a release caused it, roll back in Vercel first and investigate afterwards. Finish every incident with a test that fails without the fix.
