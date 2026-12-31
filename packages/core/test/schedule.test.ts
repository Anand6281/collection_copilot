import assert from "node:assert/strict";
import { test } from "node:test";
import { approveDraft, DEFAULT_REMINDERS, demoStore, draftFollowUp, parseReminderSettings, runScheduled, scheduledStage, type Outbox } from "../src/index.ts";

const now = new Date("2026-06-15T13:00:00Z"), day = (n: number) => new Date(now.getTime() + n * 86_400_000);
const drafter = async () => ({ subject: "s", body: "b", needsHuman: false, reason: "", costUsd: 0.01 });
const outbox = (over: Partial<Outbox> = {}) => {
  const sent: string[] = [];
  return { sent, out: { sendEmail: async (to: string) => { sent.push(to); }, logToCrm: async () => {}, onCrmError: () => {}, ...over } };
};
/** One invoice, due in 20 days. */
const one = () => { const s = demoStore(now), i = s.data.invoices[0]!; i.dueDate = day(20).toISOString().slice(0, 10); s.data.invoices = [i]; return { s, i }; };

test("each day maps to the right reminder", () => {
  const at = (days: number) => scheduledStage(days, DEFAULT_REMINDERS);
  assert.deepEqual([-15, -14, -8, -7, -2, -1, 0, 1, 40].map(at), [null, "upcoming_1", "upcoming_1", "upcoming_2", "upcoming_2", "upcoming_3", "upcoming_3", "final", "final"]);
  assert.equal(scheduledStage(2, { before: [14, 7, 1], after: 5 }), null);
});

test("a daily run sends three emails before the due date and one after, never twice", async () => {
  const { s } = one(), { sent, out } = outbox(), log: string[] = [];
  for (let d = 0; d <= 60; d++) for (let twice = 0; twice < 2; twice++) {
    const { sent: n } = await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(d));
    if (n) log.push(`day ${d}: ${(await s.drafts()).at(-1)!.stage}`);
  }
  assert.deepEqual(log, ["day 6: upcoming_1", "day 13: upcoming_2", "day 19: upcoming_3", "day 21: final"]);
  assert.equal(sent.length, 4);
});

test("a paid invoice gets no more reminders", async () => {
  const { s, i } = one(), { sent, out } = outbox();
  await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(6));
  i.status = "paid";
  await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(25));
  assert.equal(sent.length, 1);
});

test("a draft that needs a person waits, and so does one without an address", async () => {
  const { s } = one(), { sent, out } = outbox();
  assert.deepEqual(await runScheduled(s, async () => ({ ...(await drafter()), needsHuman: true, reason: "dispute" }), out, DEFAULT_REMINDERS, day(6)), { sent: 0, waiting: 1 });
  assert.deepEqual(await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(7)), { sent: 0, waiting: 0 });
  s.data.customers[0]!.email = null;
  assert.deepEqual(await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(13)), { sent: 0, waiting: 1 });
  assert.equal(sent.length, 0);
  assert.deepEqual((await s.drafts()).map((d) => d.status), ["pending", "pending"]);
});

test("a failed send is reported and never repeated", async () => {
  const { s } = one(); let tries = 0;
  const { out } = outbox({ sendEmail: async () => { tries++; throw new Error("mail down"); } });
  await assert.rejects(runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(6)), /1 of 1/);
  await runScheduled(s, drafter, out, DEFAULT_REMINDERS, day(7));
  assert.equal(tries, 1);
  assert.equal((await s.drafts())[0]!.status, "failed");
});

test("a person can draft again after dismissing, the schedule cannot, and a sent email stays sent", async () => {
  const s = demoStore(now), { sent, out } = outbox(), id = "inv-1017";
  await draftFollowUp(s, id, drafter, now);
  await s.dismissDraft((await s.drafts())[0]!.id);
  s.data.invoices = s.data.invoices.filter((i) => i.id === id);
  assert.deepEqual(await runScheduled(s, drafter, out, DEFAULT_REMINDERS, now), { sent: 0, waiting: 0 });
  assert.equal(await draftFollowUp(s, id, async () => ({ ...(await drafter()), subject: "new" }), now), "drafted");
  const [d, ...rest] = await s.drafts();
  assert.deepEqual([rest.length, d!.status, d!.subject, d!.costUsd], [0, "pending", "new", 0.02]);
  await approveDraft(s, d!.id, out);
  assert.equal(await draftFollowUp(s, id, drafter, now), "not-needed");
  assert.equal(sent.length, 1);
});

test("settings are checked", () => {
  const good = { auto: "on", first: "14", second: "7", third: "1", after: "3" };
  assert.deepEqual(parseReminderSettings(good), { auto: true, before: [14, 7, 1], after: 3 });
  assert.equal(parseReminderSettings({ ...good, auto: null }).auto, false);
  for (const bad of ["0", "61", "1.5", "-3", "", "x"]) assert.throws(() => parseReminderSettings({ ...good, after: bad }), /1 to 60/);
  assert.throws(() => parseReminderSettings({ ...good, second: "14" }), /closer to the due date/);
});
