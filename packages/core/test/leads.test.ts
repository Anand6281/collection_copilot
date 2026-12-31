import assert from "node:assert/strict";
import { test } from "node:test";
import { demoDocs, demoLeads, parseLead, researchLead, scoreLead, searchDocs, sendLead, splitDoc, type Research } from "../src/index.ts";

const research: Research = { industry: "legal", employees: 50, findings: [{ kind: "hiring", fact: "f", url: "https://a.example" }, { kind: "hiring", fact: "g", url: "https://a.example" }], subject: "s", body: "b", costUsd: 0 };

test("scores are explainable and repeated signals count once", () => {
  assert.equal(scoreLead(research).score, 80);
  assert.deepEqual(scoreLead(research).parts.map((p) => p.label), ["Right size", "Target industry", "Hiring"]);
  assert.equal(scoreLead({ industry: "unknown", employees: null, findings: [] }).score, 0);
});
test("lead input is cleaned and validated", () => {
  assert.equal(parseLead({ company: " A ", domain: "https://www.Example.com/x?y", email: "A@B.co", contactName: "" }).domain, "example.com");
  for (const bad of [{ domain: "localhost" }, { email: "nope" }, { company: "" }]) assert.throws(() => parseLead({ company: "A", domain: "a.co", email: "a@b.co", contactName: "", ...bad }));
});
test("research, then one send, even when clicked twice", async () => {
  const s = demoLeads(); let sent = 0;
  assert.equal(await sendLead(s, "l1", async () => { sent++; }), "already-handled");
  await Promise.all([researchLead(s, s, "l1", async () => research), researchLead(s, s, "l1", async () => assert.fail("ran twice"))]);
  await Promise.all([1, 2].map(() => sendLead(s, "l1", async () => { sent++; })));
  assert.equal(sent, 1);
  assert.deepEqual([(await s.leads())[0]!.status, (await s.leads())[0]!.score], ["sent", 80]);
});
test("failed research can be tried again, a failed send cannot", async () => {
  const s = demoLeads(), boom = async () => { throw new Error("x"); };
  await assert.rejects(researchLead(s, s, "l1", boom));
  assert.equal(await researchLead(s, s, "l1", async () => research), "ready");
  await assert.rejects(sendLead(s, "l1", boom));
  assert.equal(await sendLead(s, "l1", async () => {}), "already-handled");
});
test("saved demo leads restore, and tampered ones are ignored", async () => {
  const a = demoLeads(), b = demoLeads(); await researchLead(a, a, "l1", async () => research);
  b.load(a.save()); assert.deepEqual(await b.leads(), await a.leads());
  for (const bad of ["{", "[null]", '[{"id":"l1","status":"ready","research":{}}]', a.save().replaceAll("https://", "javascript:")]) { const s = demoLeads(); s.load(bad); assert.equal((await s.leads())[0]!.status, "new"); }
});
test("document search finds the right page, and splitting keeps all text", () => {
  assert.equal(searchDocs(demoDocs, "Who can approve a refund?")[0]?.id, "d2");
  assert.deepEqual(searchDocs(demoDocs, "What is the wifi password?"), []);
  const text = ["a".repeat(900), "b".repeat(900), "c".repeat(3200)].join("\n\n"), parts = splitDoc("T", text);
  assert.ok(parts.every((p) => p.body.length <= 1500));
  assert.equal(parts.map((p) => p.body).join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
});
