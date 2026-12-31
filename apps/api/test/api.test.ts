import assert from "node:assert/strict";
import { test } from "node:test";
import { demoAnswerer } from "@app/ai";
import { demoDocs, searchDocs } from "@app/core";
import { buildApp } from "../src/routes.ts";

const make = (apiKey: string | null = null) => buildApp({ find: async (q) => searchDocs(demoDocs, q), answer: demoAnswerer, apiKey });

test("answers with a source", async () => {
  const r = await make().inject({ method: "POST", url: "/ask", payload: { question: "Who approves a refund?" } });
  assert.equal(r.statusCode, 200); assert.equal(r.json().sources[0].title, "Refund policy");
});
test("rejects bad input before any work runs", async () => {
  for (const payload of [{}, { question: "x" }, { question: "a".repeat(501) }]) assert.equal((await make().inject({ method: "POST", url: "/ask", payload })).statusCode, 400);
});
test("needs the API key everywhere except health", async () => {
  const app = make("secret");
  assert.equal((await app.inject("/health")).statusCode, 200);
  assert.equal((await app.inject("/documents?q=refund")).statusCode, 401);
  assert.equal((await app.inject({ url: "/documents?q=refund", headers: { authorization: "Bearer secret" } })).statusCode, 200);
});
test("scores a lead", async () => {
  const r = await make().inject({ method: "POST", url: "/leads/score", payload: { industry: "legal", employees: 50, findings: [] } });
  assert.equal(r.json().score, 70);
});
