/** Sends ONE real email to you, using a sample invoice. Usage: npm run test:email -- you@example.com */
import { approveDraft, demoStore, runFollowUps } from "@app/core";
import { createDrafter, demoClaude } from "@app/ai";
import { ApiError, sendMail, sendWithResend } from "@app/integrations";

const to = process.argv[2], e = process.env;
const viaM365 = Boolean(e.M365_TENANT_ID && e.M365_CLIENT_ID && e.M365_CLIENT_SECRET && e.M365_SENDER);
if (!to || !/^[^\s@]+@[^\s@]+$/.test(to)) fail("Add your own email address: npm run test:email -- you@example.com");
if (!viaM365 && !e.RESEND_API_KEY) fail("Add RESEND_API_KEY to apps/web/.env.local first");

const store = demoStore();
store.data.invoices = store.data.invoices.slice(0, 1);
store.data.customers[0]!.email = to; // sample customer, real inbox: yours
await runFollowUps(store, createDrafter(demoClaude));
const draft = (await store.drafts())[0]!;
try {
  await approveDraft(store, draft.id, {
    sendEmail: async (address, subject, body) => {
      const mail = { to: address, subject: `[Test] ${subject}`, body };
      if (viaM365) await sendMail({ tenantId: e.M365_TENANT_ID!, clientId: e.M365_CLIENT_ID!, clientSecret: e.M365_CLIENT_SECRET!, sender: e.M365_SENDER! }, mail);
      else await sendWithResend({ apiKey: e.RESEND_API_KEY!, from: e.RESEND_FROM }, mail);
    },
    logToCrm: async () => {}, onCrmError: () => {},
  });
  console.log(`Accepted by ${viaM365 ? "Microsoft 365" : "Resend"} for ${to}. Check your inbox and spam folder.`);
} catch (error) {
  const hint = error instanceof ApiError && error.status === 401 ? " Check the API key."
    : error instanceof ApiError && error.status === 403 ? " Without your own domain, Resend only sends to the address you signed up with." : "";
  fail(`Not sent: ${error instanceof Error ? error.message : error}.${hint}`);
}
function fail(message: string): never { console.error(message); process.exit(1); }
