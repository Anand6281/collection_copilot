"use server";
import { forInvoice } from "@app/ai";
import { invoiceDoc, parseInvoice } from "@app/core";
import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { answerer } from "./services.ts";
import { currentOrg, currentStore } from "./store.ts";
import type { AskState } from "./workspace-actions.ts";

/** Returns a message to show, or goes back to the list when the invoice is saved. */
export async function addInvoice(_: string | null, form: FormData): Promise<string | null> {
  let invoice;
  try { invoice = parseInvoice({ customer: form.get("customer"), email: form.get("email"), number: form.get("number"), amount: form.get("amount"),
    currency: form.get("currency"), dueDate: form.get("dueDate"), payUrl: form.get("payUrl") }); }
  catch (error) { return (error as Error).message; }
  const org = await currentOrg();
  if (!org) return "Adding invoices is off in the demo.";
  const { error } = await org.db.rpc("add_invoice", { p_customer: invoice.customer, p_email: invoice.email, p_number: invoice.number,
    p_amount: invoice.amountDue, p_currency: invoice.currency, p_due: invoice.dueDate, p_pay_url: invoice.payUrl });
  if (error?.code === "23505") return "You already have an invoice with that number.";
  if (error) { Sentry.captureException(error); return "The invoice could not be saved. Try again."; }
  revalidatePath("/");
  redirect("/");
}

/** Answers a question from one invoice's own details. The id is checked against the signed-in company's invoices. */
export async function askInvoice(id: string, _: AskState, form: FormData): Promise<AskState> {
  const question = String(form.get("question") ?? "").trim();
  if (question.length < 2 || question.length > 500) return { question, error: "Ask a question of up to 500 characters." };
  const store = await currentStore();
  try {
    const invoice = (await store.invoices()).find((i) => i.id === id && i.status === "open");
    if (!invoice) return { question, error: "This invoice is no longer open." };
    const doc = invoiceDoc(invoice, await store.customer(invoice.customerId), await store.drafts(), new Date());
    return { question, answer: await forInvoice(answerer())(question, [doc]) };
  } catch (error) { Sentry.captureException(error); return { question, error: "The question could not be answered. Try again." }; }
}

export async function markPaid(form: FormData) {
  const org = await currentOrg();
  if (org) await org.db.rpc("mark_invoice_paid", { p_id: String(form.get("id")) }).throwOnError();
  revalidatePath("/");
}
