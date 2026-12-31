import { createHash, timingSafeEqual } from "node:crypto";
import type { Answerer } from "@app/ai";
import { INDUSTRIES, scoreLead, SIGNALS, type Doc, type Research } from "@app/core";
import Fastify from "fastify";

export interface Deps { find(query: string): Promise<Doc[]>; answer: Answerer; /** Null leaves the API open, for the demo only. */ apiKey: string | null; logger?: boolean }

const hash = (s: string) => createHash("sha256").update(s).digest();
const question = { type: "string", minLength: 2, maxLength: 500 } as const;

export function buildApp({ find, answer, apiKey, logger = false }: Deps) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 });

  app.addHook("onRequest", async (request, reply) => {
    if (apiKey === null || request.url === "/health") return;
    if (!timingSafeEqual(hash(request.headers.authorization ?? ""), hash(`Bearer ${apiKey}`))) return reply.code(401).send({ error: "unauthorized" });
  });

  app.get("/health", async () => ({ ok: true }));

  app.get<{ Querystring: { q: string } }>("/documents", {
    schema: { querystring: { type: "object", required: ["q"], properties: { q: question } } },
  }, async (request) => ({ documents: await find(request.query.q) }));

  app.post<{ Body: { question: string } }>("/ask", {
    schema: { body: { type: "object", required: ["question"], additionalProperties: false, properties: { question } } },
  }, async (request) => {
    const { found, answer: text, sources } = await answer(request.body.question, await find(request.body.question));
    return { found, answer: text, sources };
  });

  app.post<{ Body: Pick<Research, "industry" | "employees" | "findings"> }>("/leads/score", {
    schema: { body: { type: "object", required: ["industry", "employees", "findings"], properties: {
      industry: { type: "string", enum: [...INDUSTRIES] }, employees: { type: ["integer", "null"], minimum: 1 },
      findings: { type: "array", maxItems: 20, items: { type: "object", required: ["kind", "fact", "url"], properties: {
        kind: { type: "string", enum: [...SIGNALS] }, fact: { type: "string" }, url: { type: "string" } } } },
    } } },
  }, async (request) => scoreLead(request.body));

  return app;
}
