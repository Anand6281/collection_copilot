/** Tries every service that has a key and says what works. Never prints a key. Sends no email. Costs a few cents of Claude credit. */
import { demoDocs, demoLeads, demoStore, searchDocs } from "@app/core";
import { createAnswerer, createDrafter, createResearcher, type ClaudeClient } from "@app/ai";

const e = process.env, has = (...names: string[]) => names.every((n) => e[n]?.trim());
let failed = 0;
async function check(name: string, ready: boolean, run: () => Promise<string>) {
  if (!ready) return console.log(`SKIP  ${name}: no key yet`);
  try { console.log(`OK    ${name}: ${await run()}`); }
  catch (error) { failed++; console.log(`FAIL  ${name}: ${error instanceof Error ? error.message.slice(0, 300) : "unknown error"}`); }
}
async function get(url: string, headers: Record<string, string>, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(20_000) }).catch(() => { throw new Error("could not connect. Check the internet connection and the address"); });
  if (res.status === 401 || res.status === 403) throw new Error("the key was refused");
  return res;
}

const base = e.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ""), secret = { apikey: e.SUPABASE_SECRET_KEY ?? "" };
const rows = async (table: string, columns: string) => {
  const res = await get(`${base}/rest/v1/${table}?select=${columns}&limit=1000`, secret);
  if (!res.ok) throw new Error(`table "${table}" is missing. Run every file in supabase/migrations`);
  return await res.json() as Record<string, unknown>[];
};
await check("Supabase sign-in", has("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), async () => {
  const res = await get(`${base}/auth/v1/settings`, { apikey: e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return "the publishable key works";
});
await check("Supabase data", has("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"), async () => {
  for (const t of ["customers", "policies", "documents", "drafts", "leads", "subscriptions", "integration_tokens", "reminder_settings"]) await rows(t, "org_id");
  const members = await rows("members", "user_id"), invoices = await rows("invoices", "id");
  if (!members.length) throw new Error("no user belongs to a company yet. Create your login, then run supabase/sample-data.sql");
  return `all tables found, ${members.length} member(s), ${invoices.length} invoice(s)`;
});
await check("Supabase sign-up", has("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"), async () => {
  // Without a signed-in user the function refuses, so this creates nothing. Only a missing function returns 404.
  const res = await fetch(`${base}/rest/v1/rpc/create_company`, { method: "POST", headers: { ...secret, "content-type": "application/json" }, body: '{"p_name":"check"}', signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) throw new Error("create_company is missing. Run supabase/migrations/20260301000000_sign_up.sql");
  const auth = await (await get(`${base}/auth/v1/settings`, { apikey: e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! })).json() as { disable_signup?: boolean; mailer_autoconfirm?: boolean };
  if (auth.disable_signup) throw new Error("new accounts are turned off in Supabase, under Authentication");
  return auth.mailer_autoconfirm ? "new users can sign up right away" : "new users must confirm their email first";
});
await check("Supabase manual invoices", has("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"), async () => {
  // Nobody is signed in and the id does not exist, so this changes nothing. Only a missing function returns 404.
  const res = await fetch(`${base}/rest/v1/rpc/mark_invoice_paid`, { method: "POST", headers: { ...secret, "content-type": "application/json" }, body: '{"p_id":"00000000-0000-0000-0000-000000000000"}', signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) throw new Error("add_invoice is missing. Run supabase/migrations/20260401000000_manual_invoices.sql");
  return "invoices can be added by hand";
});
await check("Supabase security", has("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), async () => {
  const res = await fetch(`${base}/rest/v1/invoices?select=id&limit=1`, { headers: { apikey: e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! }, signal: AbortSignal.timeout(20_000) });
  if (res.ok && ((await res.json()) as unknown[]).length) throw new Error("a stranger can read invoices! Run the migrations again");
  return "a stranger cannot read invoices";
});

const claude = has("ANTHROPIC_API_KEY") ? new (await import("@anthropic-ai/sdk")).default({ apiKey: e.ANTHROPIC_API_KEY! }) as ClaudeClient : null;
await check("Claude: invoice emails", Boolean(claude), async () => {
  const store = demoStore(), now = new Date(), d = await createDrafter(claude!)({ invoice: store.data.invoices[0]!, stage: "friendly", store, now });
  return `wrote "${d.subject}" for $${d.costUsd.toFixed(3)}`;
});
await check("Claude: document answers", Boolean(claude), async () => {
  const q = "Who can approve a $200 refund?", a = await createAnswerer(claude!)(q, searchDocs(demoDocs, q));
  if (!a.found) throw new Error("it did not find an answer that is in the documents");
  return `quoted ${a.sources[0]!.title}`;
});
await check("Claude: lead research", Boolean(claude), async () => {
  const lead = (await demoLeads().leads())[0]!, r = await createResearcher(claude!)({ ...lead, company: "Cloudflare", domain: "cloudflare.com" }, null);
  return `found ${r.findings.length} fact(s) with sources for $${r.costUsd.toFixed(3)}`;
});

await check("Resend", has("RESEND_API_KEY"), async () => { // an empty message is rejected, so nothing is sent, but the key is still checked
  const res = await get("https://api.resend.com/emails", { authorization: `Bearer ${e.RESEND_API_KEY}`, "content-type": "application/json" }, { method: "POST", body: "{}" });
  if (res.status !== 422 && res.status !== 400) throw new Error(`unexpected reply, HTTP ${res.status}`);
  if (!has("RESEND_FROM")) throw new Error("the key works, but RESEND_FROM is empty. Use onboarding@resend.dev");
  return "the key works. To send one for real: npm run test:email -- you@example.com";
});
const ping = (name: string, key: string, url: string, headers: () => Record<string, string>) => check(name, has(key), async () => {
  const res = await get(url, headers());
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return "the key works";
});
await ping("Stripe", "STRIPE_SECRET_KEY", "https://api.stripe.com/v1/balance", () => ({ authorization: `Bearer ${e.STRIPE_SECRET_KEY}` }));
await ping("HubSpot", "HUBSPOT_TOKEN", "https://api.hubapi.com/crm/v3/objects/contacts?limit=1", () => ({ authorization: `Bearer ${e.HUBSPOT_TOKEN}` }));
await ping("Apollo", "APOLLO_API_KEY", "https://api.apollo.io/api/v1/organizations/enrich?domain=cloudflare.com", () => ({ "x-api-key": e.APOLLO_API_KEY! }));
await ping("Instantly", "INSTANTLY_API_KEY", "https://api.instantly.ai/api/v2/campaigns?limit=1", () => ({ authorization: `Bearer ${e.INSTANTLY_API_KEY}` }));
await check("Microsoft 365", has("M365_TENANT_ID", "M365_CLIENT_ID", "M365_CLIENT_SECRET"), async () => {
  const res = await fetch(`https://login.microsoftonline.com/${e.M365_TENANT_ID}/oauth2/v2.0/token`, { method: "POST", signal: AbortSignal.timeout(20_000), body: new URLSearchParams({
    client_id: e.M365_CLIENT_ID!, client_secret: e.M365_CLIENT_SECRET!, grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default" }) });
  if (!res.ok) throw new Error("sign-in was refused. Check the tenant, client id and secret");
  return "sign-in works";
});

console.log(failed ? `\n${failed} problem(s) to fix. Copy this list to Claude; it contains no keys.` : "\nEverything that has a key works.");
process.exitCode = failed ? 1 : 0;
