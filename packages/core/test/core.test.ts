import assert from "node:assert/strict";
import { test } from "node:test";
import { approveDraft, daysOverdue, demoStore, draftFollowUp, formatMoney, needsFollowUp, runFollowUps, stageFor, type Outbox } from "../src/index.ts";

const now = new Date("2026-06-15T23:30:00Z");
const drafter = async () => ({ subject: "s", body: "b", needsHuman: false, reason: "", costUsd: 0 });
const outbox = (over: Partial<Outbox> = {}) => {
  const sent: string[] = [];
  return { sent, out: { sendEmail: async (to: string) => { sent.push(to); }, logToCrm: async () => {}, onCrmError: () => {}, ...over } };
};

test("overdue days and stage boundaries", () => {
  assert.equal(daysOverdue("2026-06-15", now), 0);
  assert.equal(daysOverdue("2026-06-14", now), 1);
  assert.deepEqual([0, 1, 6, 7, 20, 21].map(stageFor), [null, "friendly", "friendly", "firm", "firm", "final"]);
});

test("money respects currencies without cents", () => {
  assert.equal(formatMoney(860050, "USD"), "$8,600.50");
  assert.equal(formatMoney(5000, "JPY"), "¥5,000");
});

test("paid and not-yet-due invoices are skipped", async () => {
  const s = demoStore(now);
  s.data.invoices[0]!.status = "paid";
  assert.deepEqual(needsFollowUp(await s.invoices(), [], now).map((x) => x.invoice.number), ["INV-1032", "INV-1017"]);
});

test("running the job twice creates no duplicates", async () => {
  const s = demoStore(now);
  assert.deepEqual(await runFollowUps(s, drafter, now), { created: 3 });
  assert.deepEqual(await runFollowUps(s, drafter, now), { created: 0 });
});

test("drafting one invoice leaves the others alone, and never drafts twice", async () => {
  const s = demoStore(now); let calls = 0;
  const counted = async () => { calls++; return drafter(); };
  assert.equal(await draftFollowUp(s, "inv-1032", counted, now), "drafted");
  assert.equal(await draftFollowUp(s, "inv-1032", counted, now), "not-needed");
  assert.equal(await draftFollowUp(s, "inv-1050", counted, now), "not-needed"); // not due yet
  assert.equal(await draftFollowUp(s, "unknown", counted, now), "not-needed");
  assert.deepEqual((await s.drafts()).map((d) => [d.invoiceId, d.stage]), [["inv-1032", "firm"]]);
  assert.equal(calls, 1);
});

test("one failure keeps the others and still fails the job", async () => {
  const s = demoStore(now);
  await assert.rejects(runFollowUps(s, async (i) => {
    if (i.invoice.number === "INV-1032") throw new Error("boom");
    return drafter();
  }, now), /1 of 3/);
  assert.equal((await s.drafts()).length, 2);
});

test("a double click sends one email", async () => {
  const s = demoStore(now); await runFollowUps(s, drafter, now);
  const id = (await s.drafts())[0]!.id; const { sent, out } = outbox();
  const results = await Promise.all([approveDraft(s, id, out), approveDraft(s, id, out)]);
  assert.deepEqual(results.sort(), ["already-handled", "sent"]);
  assert.deepEqual(sent, ["ap@northwind.example"]);
});

test("an invoice paid after drafting is not chased", async () => {
  const s = demoStore(now); await runFollowUps(s, drafter, now);
  s.data.invoices[0]!.status = "paid"; const { sent, out } = outbox();
  await assert.rejects(approveDraft(s, (await s.drafts())[0]!.id, out), /no longer open/);
  assert.equal(sent.length, 0);
  assert.equal((await s.drafts())[0]!.status, "failed");
});

test("a CRM failure is reported but the draft stays sent", async () => {
  const s = demoStore(now); await runFollowUps(s, drafter, now);
  const errors: unknown[] = [];
  const { out } = outbox({ logToCrm: async () => { throw new Error("crm"); }, onCrmError: (e) => { errors.push(e); } });
  await approveDraft(s, (await s.drafts())[0]!.id, out);
  assert.equal((await s.drafts())[0]!.status, "sent");
  assert.equal(errors.length, 1);
});

test("demo drafts survive a round trip, and tampered data is ignored", async () => {
  const a = demoStore(now), b = demoStore(now); await runFollowUps(a, drafter, now);
  const raw = JSON.stringify(await a.drafts());
  b.loadDrafts(raw);
  assert.deepEqual(await b.drafts(), await a.drafts());
  for (const bad of [undefined, "{", "{}", "[null, 1]", '[{"id":"x"}]']) { const s = demoStore(now); s.loadDrafts(bad); assert.deepEqual(await s.drafts(), []); }
});
