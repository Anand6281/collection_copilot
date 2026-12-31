import assert from "node:assert/strict";
import { test } from "node:test";
import { demoStore, draftFollowUp, dueText, invoiceDoc } from "../src/index.ts";

const now = new Date("2026-06-15T12:00:00Z");
test("the facts of an invoice are exact", async () => {
  const s = demoStore(now), i = s.data.invoices[0]!, c = await s.customer(i.customerId);
  const before = invoiceDoc(i, c, [], now).body;
  for (const fact of ["Northwind Bakery owes $1,240.00 on invoice INV-1041.", "June 12, 2026, which is the last day to pay on time", "the invoice is 3 days late", "https://pay.example.com/INV-1041", "No reminder email has been written", "Usually pays within a week"]) assert.ok(before.includes(fact), fact);
  await draftFollowUp(s, i.id, async () => ({ subject: "s", body: "b", needsHuman: false, reason: "", costUsd: 0 }), now);
  await draftFollowUp(s, "inv-1032", async () => ({ subject: "s", body: "b", needsHuman: false, reason: "", costUsd: 0 }), now);
  const after = invoiceDoc(i, c, await s.drafts(), now).body;
  assert.match(after, /Email "Friendly reminder" is written but not sent yet\./);
  assert.doesNotMatch(after, /Firm reminder/); // another customer's email
});
test("missing details are stated, not guessed", () => {
  const i = { ...demoStore(now).data.invoices[0]!, payUrl: null };
  const body = invoiceDoc(i, null, [], now).body;
  assert.match(body, /no online payment link/); assert.match(body, /no email address/);
});
test("due dates read naturally", () => assert.deepEqual([1, 5, 0, -1, -9].map(dueText), ["1 day late", "5 days late", "Due today", "Due in 1 day", "Due in 9 days"]));
