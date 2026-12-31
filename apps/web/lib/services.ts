import Anthropic from "@anthropic-ai/sdk";
import { createAnswerer, createDrafter, createResearcher, demoAnswerer, demoClaude, demoResearcher, type ClaudeClient } from "@app/ai";
import type { Outbox } from "@app/core";
import { logNote, sendMail, sendWithResend } from "@app/integrations";
import * as Sentry from "@sentry/nextjs";
import { env, isDemo } from "./env.ts";

const claude = () => new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") }) as ClaudeClient;
export const drafter = () => createDrafter(isDemo() ? demoClaude : claude());
export const researcher = () => (isDemo() ? demoResearcher : createResearcher(claude()));
export const answerer = () => (isDemo() ? demoAnswerer : createAnswerer(claude()));

export function outbox(): Outbox {
  if (isDemo()) return { sendEmail: async (to, subject) => console.log(`[demo] email to ${to}: ${subject}`), logToCrm: async () => {}, onCrmError: () => {} };
  return {
    sendEmail: async (to, subject, body) => {
      if (!process.env.M365_TENANT_ID && process.env.RESEND_API_KEY) {
        await sendWithResend({ apiKey: process.env.RESEND_API_KEY, from: env("RESEND_FROM") }, { to, subject, body });
        return;
      }
      await sendMail({ tenantId: env("M365_TENANT_ID"), clientId: env("M365_CLIENT_ID"),
      clientSecret: env("M365_CLIENT_SECRET"), sender: env("M365_SENDER") }, { to, subject, body });
    },
    logToCrm: async (email, mail) => {
      if (process.env.HUBSPOT_TOKEN) await logNote(process.env.HUBSPOT_TOKEN, email, `Sent: ${mail.subject}\n\n${mail.body}`);
    },
    onCrmError: (error) => { Sentry.captureException(error, { tags: { service: "hubspot" } }); },
  };
}
