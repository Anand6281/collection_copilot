import Anthropic from "@anthropic-ai/sdk";
import { createAnswerer, demoAnswerer, type ClaudeClient } from "@app/ai";
import { serviceDocs } from "@app/db";
import Fastify from "fastify"; // Vercel finds the Fastify entry file by this import
import { buildApp } from "./routes.ts";

void Fastify;
const demo = process.env.DEMO_MODE === "1", apiKey = process.env.API_KEY ?? null;
if (!demo && !apiKey) throw new Error("Set API_KEY, or DEMO_MODE=1 for sample data");

const app = buildApp({ find: serviceDocs(), answer: demo ? demoAnswerer : createAnswerer(new Anthropic() as ClaudeClient), apiKey: demo ? null : apiKey, logger: true });
await app.listen({ port: Number(process.env.PORT ?? 4000), host: process.env.HOST ?? "127.0.0.1" });
