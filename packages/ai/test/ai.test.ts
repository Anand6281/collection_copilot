import assert from "node:assert/strict";
import { test } from "node:test";
import { demoStore } from "@app/core";
import { checkDraft, costUsd, createDrafter, demoClaude, type ClaudeClient } from "../src/index.ts";

const now = new Date("2026-06-15T12:00:00Z");
const setup = () => { const store = demoStore(now); return { store, invoice: store.data.invoices[0]!, stage: "friendly" as const, now }; };
const good = { subject: "Invoice INV-1041", body: "Invoice INV-1041 for $1,240.00 is late. Pay at https://pay.example.com/INV-1041.", needsHuman: false, reason: "" };
const scripted = (...replies: { stop: string; content: unknown[] }[]) => {
  const calls: any[] = [];
  const client: ClaudeClient = { messages: { async create(p) {
    calls.push(structuredClone(p)); const r = replies[Math.min(calls.length, replies.length) - 1]!;
    return { content: r.content, stop_reason: r.stop, usage: { input_tokens: 1000, output_tokens: 100 } };
  } } };
  return { client, calls };
};
const final = (d: object) => ({ stop: "end_turn", content: [{ type: "text", text: JSON.stringify(d) }] });

test("tools run, then a valid draft comes back", async () => {
  assert.deepEqual(checkDraft(await createDrafter(demoClaude)(setup()), setup().invoice), []);
});

test("an invoice without a payment link still gets a draft, with no link in it", async () => {
  const s = setup(); s.invoice.payUrl = null;
  const { client, calls } = scripted(final({ ...good, body: "Invoice INV-1041 for $1,240.00 is late. Reply to this email for payment details." }));
  assert.equal((await createDrafter(client)(s)).needsHuman, false);
  assert.equal(JSON.parse(calls[0].messages[0].content).paymentLink, null);
  assert.match(calls[0].system, /missing link alone is no reason/);
  assert.ok(checkDraft(good, s.invoice).length); // an invented link is refused
});

test("a reminder before the due date never says the invoice is late", async () => {
  const s = { ...setup(), stage: "upcoming_2" as const }; s.invoice.dueDate = "2026-06-22";
  const d = await createDrafter(demoClaude)(s);
  assert.deepEqual(checkDraft(d, s.invoice, true), []);
  assert.match(d.body, /due on 2026-06-22/);
  assert.ok(checkDraft(good, s.invoice, true).some((p) => /not due yet/.test(p)));
  const { client, calls } = scripted(final({ ...good, body: good.body.replace("is late", "is due soon") }));
  await createDrafter(client)(s);
  const brief = JSON.parse(calls[0].messages[0].content);
  assert.deepEqual([brief.stage, brief.reminderNumber, brief.daysUntilDue, brief.daysOverdue], ["upcoming", 2, 7, undefined]);
});

test("a disputed invoice is flagged for a person", async () => {
  const s = setup();
  assert.equal((await createDrafter(demoClaude)({ ...s, invoice: s.store.data.invoices[2]! })).needsHuman, true);
});

test("checks catch wrong amounts, links, threats and bad subjects", () => {
  const { invoice } = setup();
  assert.deepEqual(checkDraft(good, invoice), []);
  const bad = (over: object) => checkDraft({ ...good, ...over }, invoice).length;
  assert.ok(bad({ body: good.body.replace("1,240", "2,240") }));
  assert.ok(bad({ body: `${good.body} Or send $50.` }));
  assert.ok(bad({ body: `${good.body} See https://evil.example` }));
  assert.ok(bad({ body: `${good.body} We will take legal action.` }));
  assert.ok(bad({ subject: "INV-1041\nBcc: x@y.z" }));
});

test("a bad draft gets one repair, and costs add up", async () => {
  const { client, calls } = scripted(final({ ...good, body: `${good.body} We will sue.` }), final(good));
  const d = await createDrafter(client)(setup());
  assert.match(calls[1].messages.at(-1).content, /threats/);
  assert.ok(Math.abs(d.costUsd - 2 * costUsd({ input_tokens: 1000, output_tokens: 100 })) < 1e-12);
});

test("a draft that stays bad is rejected", async () => {
  await assert.rejects(createDrafter(scripted(final({ ...good, body: "Pay us" })).client)(setup()), /failed checks/);
});

test("tool errors go back to Claude, endless loops stop, refusals throw", async () => {
  const loop = scripted({ stop: "tool_use", content: [{ type: "tool_use", id: "x", name: "drop_table", input: {} }] });
  await assert.rejects(createDrafter(loop.client)(setup()), /after 8 turns/);
  assert.equal(loop.calls[1].messages.at(-1).content[0].is_error, true);
  await assert.rejects(createDrafter(scripted({ stop: "refusal", content: [] }).client)(setup()), /refusal/);
});
