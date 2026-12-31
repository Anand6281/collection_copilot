import type { Doc } from "./docs.ts";
import { daysOverdue, formatMoney } from "./rules.ts";
import type { Customer, Draft, Invoice, Stage } from "./types.ts";

export const STAGE_NAMES: Record<Stage, string> = { upcoming_1: "First reminder, before the due date", upcoming_2: "Second reminder, before the due date", upcoming_3: "Third reminder, before the due date",
  friendly: "Friendly reminder", firm: "Firm reminder", final: "Final reminder" };
export const formatDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
export function dueText(days: number): string {
  const n = Math.abs(days), unit = n === 1 ? "day" : "days";
  return days > 0 ? `${n} ${unit} late` : days === 0 ? "Due today" : `Due in ${n} ${unit}`;
}

const EMAIL_STATE: Record<Draft["status"], string> = { sent: "was sent", pending: "is written but not sent yet", dismissed: "was dismissed and not sent", sending: "may not have been sent", failed: "may not have been sent" };

/** Everything we know about one invoice, as sentences to answer questions from. Code writes the amounts and dates, never Claude. */
export function invoiceDoc(invoice: Invoice, customer: Customer | null, drafts: Draft[], now: Date): Doc {
  const name = customer?.name ?? "The customer", days = daysOverdue(invoice.dueDate, now), emails = drafts.filter((d) => d.invoiceId === invoice.id);
  return { id: invoice.id, title: `Invoice ${invoice.number}`, body: [
    `${name} owes ${formatMoney(invoice.amountDue, invoice.currency)} on invoice ${invoice.number}.`,
    `The due date is ${formatDate(invoice.dueDate)}, which is the last day to pay on time.`,
    `Today is ${formatDate(now.toISOString().slice(0, 10))}, and the invoice is ${days > 0 ? dueText(days) : dueText(days).toLowerCase()}.`,
    `The invoice has not been paid yet.`,
    invoice.payUrl ? `The customer can pay online at ${invoice.payUrl} .` : "There is no online payment link for this invoice.",
    customer?.email ? `Reminder emails go to ${customer.email} .` : "There is no email address for this customer.",
    ...(emails.length ? emails.map((d) => `Email "${STAGE_NAMES[d.stage]}" ${EMAIL_STATE[d.status]}.`) : ["No reminder email has been written or sent yet."]),
    customer?.notes ? `Account notes: ${customer.notes}` : "",
  ].filter(Boolean).join("\n") };
}
