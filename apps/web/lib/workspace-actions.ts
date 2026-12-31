"use server";
import type { Answer } from "@app/ai";
import { parseLead, researchLead, sendLead } from "@app/core";
import { addToCampaign, enrichCompany } from "@app/integrations";
import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { env, isDemo } from "./env.ts";
import { answerer, outbox, researcher } from "./services.ts";
import { currentOrg } from "./store.ts";
import { addDoc, currentLeads, findDocs, saveDemoLeads, serverLeads, subscriptionStatus } from "./workspace.ts";

const id = (form: FormData) => String(form.get("id"));
const PAID = ["active", "trialing"];

export async function addLead(_: string | null, form: FormData): Promise<string | null> {
  if (isDemo()) return "Adding leads is off in the demo.";
  let lead;
  try { lead = parseLead({ company: form.get("company"), domain: form.get("domain"), email: form.get("email"), contactName: form.get("contactName") }); }
  catch (error) { return (error as Error).message; }
  try { await (await currentLeads()).addLead(lead); }
  catch (error) {
    if (error instanceof Error && /already/.test(error.message)) return error.message;
    Sentry.captureException(error); return "The lead could not be saved. Try again.";
  }
  revalidatePath("/leads");
  return null;
}
export async function research(form: FormData) {
  if (process.env.STRIPE_PRICE_ID && !isDemo() && !PAID.includes((await subscriptionStatus()).status)) redirect("/billing");
  const store = await currentLeads(), run = researcher();
  try {
    await researchLead(store, serverLeads(store), id(form), async (lead) => {
      const key = process.env.APOLLO_API_KEY;
      const vendor = key && !isDemo() ? await enrichCompany(key, lead.domain).catch((e) => { Sentry.captureException(e); return null; }) : null; // helpful, not required
      return run(lead, vendor);
    });
  } catch (error) { Sentry.captureException(error); } // the page shows it as failed
  await saveDemoLeads(store);
  revalidatePath("/leads");
}
export async function approveLead(form: FormData) {
  const store = await currentLeads(), out = outbox();
  try {
    await sendLead(store, id(form), async (lead, mail) => {
      const body = isDemo() ? mail.body : `${mail.body}\n\n${env("OUTREACH_FOOTER")}`;
      const key = process.env.INSTANTLY_API_KEY;
      if (key && !isDemo()) await addToCampaign({ apiKey: key, campaignId: env("INSTANTLY_CAMPAIGN_ID") }, { email: lead.email, firstName: lead.contactName, company: lead.company, website: lead.domain, body });
      else await out.sendEmail(lead.email, mail.subject, body);
      await out.logToCrm(lead.email, { subject: mail.subject, body }).catch(out.onCrmError);
    });
  } catch (error) { Sentry.captureException(error); }
  await saveDemoLeads(store);
  revalidatePath("/leads");
}
export async function dismissLead(form: FormData) {
  const store = await currentLeads();
  await store.moveLead(id(form), "ready", "dismissed");
  await saveDemoLeads(store);
  revalidatePath("/leads");
}

export type AskState = { question: string; answer?: Answer; error?: string } | null;
export async function ask(_: AskState, form: FormData): Promise<AskState> {
  const question = String(form.get("question") ?? "").trim();
  if (question.length < 2 || question.length > 500) return { question, error: "Ask a question of up to 500 characters." };
  try { return { question, answer: await answerer()(question, await findDocs(question)) }; }
  catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error; // sign-in redirect
    Sentry.captureException(error); return { question, error: "The question could not be answered. Try again." };
  }
}
export async function saveDoc(_: string | null, form: FormData): Promise<string | null> {
  if (isDemo()) return "Adding documents is off in the demo.";
  const title = String(form.get("title") ?? "").trim(), text = String(form.get("text") ?? "").trim();
  if (!title || title.length > 150 || !text || text.length > 200_000) return "Enter a title and up to 200,000 characters of text.";
  try { await addDoc(title, text); } catch (error) { Sentry.captureException(error); return "The document could not be saved. Try again."; }
  revalidatePath("/ask");
  return null;
}

/** Opens Stripe Checkout, or the billing portal when the organisation already has a subscription. */
export async function openBilling() {
  const org = await currentOrg();
  if (!org) redirect("/billing");
  const { status, customer } = await subscriptionStatus(), stripe = new Stripe(env("STRIPE_SECRET_KEY")), back = `${env("APP_URL")}/billing`;
  const live = customer && !["canceled", "incomplete_expired", "none"].includes(status);
  const session = live ? await stripe.billingPortal.sessions.create({ customer, return_url: back })
    : await stripe.checkout.sessions.create({ mode: "subscription", line_items: [{ price: env("STRIPE_PRICE_ID"), quantity: 1 }], success_url: back, cancel_url: back,
        ...(customer ? { customer } : {}), subscription_data: { metadata: { org_id: org.orgId } } });
  redirect(session.url!);
}
