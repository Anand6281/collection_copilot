import assert from "node:assert/strict";
import { test } from "node:test";
import { demoDocs, demoLeads } from "@app/core";
import { createAnswerer, forInvoice, createResearcher, demoResearcher, OPT_OUT, type ClaudeClient } from "../src/index.ts";

const usage = { input_tokens: 0, output_tokens: 0, server_tool_use: { web_search_requests: 1 } };
const scripted = (...replies: object[]) => { const calls: any[] = []; return { calls, client: { messages: { async create(p) { calls.push(structuredClone(p)); return { usage, ...replies[Math.min(calls.length, replies.length) - 1] }; } } } as ClaudeClient }; };
const lead = (await demoLeads().leads())[0]!, url = "https://news.example/a";
const search = { stop_reason: "pause_turn", content: [{ type: "web_search_tool_result", content: [{ type: "web_search_result", url }] }] };
const save = (over = {}) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "s", name: "save_research", input: { industry: "healthcare", employees: 85, findings: [{ kind: "hiring", fact: "f", url }], subject: "Hello", body: "Hi Dana, would a short call about IT support be useful?", ...over } }] });
const answer = (o: object) => scripted({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ found: true, answer: "a", sources: [], ...o }) }] }).client;

test("research resumes after a pause, adds the opt-out, and counts search cost", async () => {
  const r = await createResearcher(scripted(search, save()).client)(lead, null);
  assert.ok(r.body.endsWith(OPT_OUT)); assert.equal(r.costUsd, 0.02);
});
test("invented sources and links are sent back once, then rejected", async () => {
  const fake = save({ findings: [{ kind: "hiring", fact: "f", url: "https://made.up" }] });
  const fixed = scripted(search, fake, save()); await createResearcher(fixed.client)(lead, null);
  assert.match(fixed.calls[2].messages.at(-1).content[0].content, /not in the search results/);
  await assert.rejects(createResearcher(scripted(search, fake).client)(lead, null), /failed checks/);
  await assert.rejects(createResearcher(scripted(search, save({ body: "Click https://x.example now, it is a great offer for you" })).client)(lead, null), /links/);
});
test("answers about an invoice cannot contain an amount that is not on it", async () => {
  const docs = [{ id: "i1", title: "Invoice 1", body: "ABC Corp owes $1,240.00 on invoice 1. The due date is June 12, 2026." }];
  const ask = (text: string) => forInvoice(createAnswerer(answer({ answer: text, sources: [{ docId: "i1", quote: "ABC Corp owes $1,240.00" }] })))("q", docs);
  assert.equal((await ask("They owe $1,240.")).found, true);
  assert.equal((await ask("They owe it by June 12.")).found, true);
  const bad = await ask("With a 5% fee they owe $1,302.00.");
  assert.deepEqual([bad.found, bad.sources.length, bad.answer], [false, 0, "This invoice does not answer that."]);
});

test("answers need a real quote from the named document", async () => {
  const ask = (o: object) => createAnswerer(answer(o))("q", demoDocs);
  assert.equal((await ask({ sources: [{ docId: "d2", quote: "Refunds  are paid within 10 business days" }] })).sources[0]!.title, "Refund policy");
  for (const sources of [[], [{ docId: "d2", quote: "Refunds are instant for everyone" }], [{ docId: "d1", quote: "Refunds are paid within 10 business days" }], [{ docId: "d2", quote: "" }]]) assert.equal((await ask({ sources })).found, false);
});
test("no matching documents means no paid call", async () => {
  const s = scripted({}); assert.equal((await createAnswerer(s.client)("q", [])).found, false); assert.equal(s.calls.length, 0);
});
test("demo research covers every sample company", async () => { for (const l of await demoLeads().leads()) assert.ok((await demoResearcher(l, null)).body.includes(l.contactName)); });
