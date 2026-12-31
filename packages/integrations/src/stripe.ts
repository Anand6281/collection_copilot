import type { InvoiceStatus } from "@app/core";

/** One shape for every billing source. */
export interface ImportedInvoice {
  source: "stripe" | "quickbooks"; externalId: string; customerExternalId: string; customerName: string; customerEmail: string | null;
  number: string; amountDue: number; currency: string; dueDate: string; status: InvoiceStatus; payUrl: string | null; changedAt: string;
}
export interface StripeInvoice {
  id?: string; number: string | null; status: string | null; customer: string | { id: string } | null; customer_name: string | null; customer_email: string | null;
  amount_remaining: number; currency: string; due_date: number | null; created: number; hosted_invoice_url?: string | null;
}
const STATUSES = ["open", "paid", "void", "uncollectible"];

/** Returns null for invoices we do not chase, such as drafts. */
export function fromStripe(i: StripeInvoice, eventCreated: number): ImportedInvoice | null {
  if (!i.id || !i.customer || !i.status || !STATUSES.includes(i.status)) return null;
  return {
    source: "stripe", externalId: i.id, customerExternalId: typeof i.customer === "string" ? i.customer : i.customer.id,
    customerName: i.customer_name ?? i.customer_email ?? "Unknown customer", customerEmail: i.customer_email,
    number: i.number ?? i.id, amountDue: i.amount_remaining, currency: i.currency.toUpperCase(),
    dueDate: new Date((i.due_date ?? i.created) * 1000).toISOString().slice(0, 10),
    status: i.status as InvoiceStatus, payUrl: i.hosted_invoice_url ?? null, changedAt: new Date(eventCreated * 1000).toISOString(),
  };
}
