import assert from "node:assert/strict";
import { test } from "node:test";
import { addToCampaign, enrichCompany, fromStripe, logNote, quickBooksInvoices, refreshQuickBooks, request, sendMail, sendWithResend, type StripeInvoice } from "../src/index.ts";

const fake = (...replies: [number, unknown?][]) => {
  const calls: { url: string; init: any }[] = [];
  return { calls, sleep: async () => {}, fetch: (async (url: string, init: any) => {
    const [status, body] = replies[calls.length] ?? [500];
    calls.push({ url, init });
    return new Response(status === 202 ? null : JSON.stringify(body ?? {}), { status });
  }) as unknown as typeof fetch };
};
const stripe: StripeInvoice = { id: "in_1", number: "A-1", status: "open", customer: "cus_1", customer_name: "Acme", customer_email: "a@b.example",
  amount_remaining: 500, currency: "usd", due_date: null, created: 1_700_000_000, hosted_invoice_url: "https://invoice.stripe.com/x" };

test("reads retry on 5xx, writes do not, 429 always does", async () => {
  const read = fake([503], [429], [200]);
  await request("https://x", {}, { ...read, service: "x" });
  assert.equal(read.calls.length, 3);
  const write = fake([503], [200]);
  await assert.rejects(request("https://x", { method: "POST" }, { ...write, service: "x" }), /HTTP 503/);
  assert.equal(write.calls.length, 1);
  await request("https://x", { method: "POST" }, { ...fake([429], [200]), service: "x" });
});

test("stripe invoices map, drafts are ignored", () => {
  assert.deepEqual([fromStripe(stripe, 1_700_000_000)?.currency, fromStripe(stripe, 0)?.dueDate], ["USD", "2023-11-14"]);
  assert.equal(fromStripe({ ...stripe, status: "draft" }, 0), null);
});

test("quickbooks pages through results and converts to cents", async () => {
  const row = (Id: string, Balance: number) => ({ Id, Balance, TxnDate: "2026-01-01", CustomerRef: { value: "9" }, MetaData: { LastUpdatedTime: "2026-01-02T00:00:00-08:00" } });
  const http = fake([200, { QueryResponse: { Invoice: Array.from({ length: 500 }, (_, i) => row(String(i), 19.99)) } }], [200, { QueryResponse: { Invoice: [row("z", 0)] } }]);
  const all = await quickBooksInvoices({ accessToken: "t", realmId: "r", since: new Date(0) }, http);
  assert.equal(all.length, 501);
  assert.deepEqual([all[0]!.amountDue, all[500]!.status, all[0]!.changedAt], [1999, "paid", "2026-01-02T08:00:00.000Z"]);
});

test("quickbooks returns the replacement refresh token", async () => {
  const r = await refreshQuickBooks({ clientId: "a", clientSecret: "b", refreshToken: "old" }, fake([200, { access_token: "t", refresh_token: "new" }]));
  assert.equal(r.refreshToken, "new");
});

test("a failed email is not retried", async () => {
  const c = { tenantId: "t", clientId: "c", clientSecret: "s", sender: "ar@x.example" }, mail = { to: "a@b.example", subject: "s", body: "b" };
  const ok = fake([200, { access_token: "t" }], [202]);
  await sendMail(c, mail, ok);
  assert.equal(JSON.parse(ok.calls[1]!.init.body).message.toRecipients[0].emailAddress.address, "a@b.example");
  const bad = fake([200, { access_token: "t" }], [503]);
  await assert.rejects(sendMail(c, mail, bad), /503/);
  assert.equal(bad.calls.length, 2);
});

test("hubspot notes are escaped, and unknown contacts are skipped", async () => {
  const http = fake([200, { results: [{ id: "7" }] }], [201]);
  assert.equal(await logNote("t", "a@b.example", "<b>hi", http), true);
  assert.match(http.calls[1]!.init.body, /&lt;b>hi/);
  assert.equal(await logNote("t", "a@b.example", "x", fake([200, { results: [] }])), false);
});

test("resend gets the right message, and a failure is not retried", async () => {
  const mail = { to: "me@x.example", subject: "s", body: "b" }, ok = fake([200, { id: "e1" }]), bad = fake([503], [200]);
  assert.equal(await sendWithResend({ apiKey: "k" }, mail, ok), "e1");
  const sent = JSON.parse(ok.calls[0]!.init.body);
  assert.deepEqual([sent.to, sent.subject, sent.text], [["me@x.example"], "s", "b"]);
  await assert.rejects(sendWithResend({ apiKey: "k" }, mail, bad), /503/);
  assert.equal(bad.calls.length, 1);
});

test("apollo facts map, unknown companies are null, bad keys throw", async () => {
  assert.deepEqual(await enrichCompany("k", "a.example", fake([200, { organization: { estimated_num_employees: 9 } }])), { employees: 9, industry: null, description: null });
  assert.equal(await enrichCompany("k", "a.example", fake([422])), null);
  await assert.rejects(enrichCompany("k", "a.example", fake([401])), /401/);
});
test("instantly gets the approved email and never a second copy", async () => {
  const http = fake([200]), lead = { email: "a@b.example", firstName: "A", company: "B", website: "b.example", body: "hi" };
  await addToCampaign({ apiKey: "k", campaignId: "c" }, lead, http);
  const sent = JSON.parse(http.calls[0]!.init.body);
  assert.deepEqual([sent.campaign, sent.personalization, sent.skip_if_in_workspace], ["c", "hi", true]);
});
