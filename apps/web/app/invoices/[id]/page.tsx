import { daysOverdue, dueText, formatDate, formatMoney, STAGE_NAMES } from "@app/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskForm } from "@/components/ask-form.tsx";
import { isDemo } from "@/lib/env.ts";
import { askInvoice } from "@/lib/invoice-actions.ts";
import { currentStore } from "@/lib/store.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const STATE = { sent: "Sent", pending: "Waiting for review", dismissed: "Dismissed", sending: "May not have been sent", failed: "May not have been sent" };

/** One open invoice, with questions answered from its own details. */
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, store = await currentStore();
  const invoice = (await store.invoices()).find((i) => i.id === id && i.status === "open");
  if (!invoice) notFound();
  const [customer, all] = await Promise.all([store.customer(invoice.customerId), store.drafts()]);
  const emails = all.filter((d) => d.invoiceId === id), days = daysOverdue(invoice.dueDate, new Date());
  return <main>
    {isDemo() && <p className="demo">Demo mode: sample data and scripted answers.</p>}
    <p className="back"><Link href="/">Back to invoices</Link></p>
    <h1>{customer?.name ?? "Unknown customer"}</h1><p className="lede">Invoice {invoice.number}</p>
    <section className="panel"><dl className="details">
      <div><dt>Amount owed</dt><dd className="big">{formatMoney(invoice.amountDue, invoice.currency)}</dd></div>
      <div><dt>Due date</dt><dd>{formatDate(invoice.dueDate)}</dd></div>
      <div><dt>Status</dt><dd>{dueText(days)}</dd></div>
      <div><dt>Customer email</dt><dd>{customer?.email ?? "None"}</dd></div>
      <div><dt>Payment link</dt><dd>{invoice.payUrl ? <a href={invoice.payUrl} target="_blank" rel="noopener noreferrer">Open</a> : "None"}</dd></div>
      <div><dt>Emails</dt><dd>{emails.length ? emails.map((d) => <span key={d.id} className="block">{STAGE_NAMES[d.stage]}: {STATE[d.status]}</span>) : "None yet"}</dd></div>
      {customer?.notes && <div className="wide"><dt>Notes</dt><dd>{customer.notes}</dd></div>}
    </dl></section>
    <section className="panel"><h2>Ask about this invoice</h2>
      <AskForm action={askInvoice.bind(null, id)} placeholder="When is the last day to pay?" examples={["How much do they owe?", "When is the last day to pay?", "Have we emailed them?"]} />
    </section>
  </main>;
}
