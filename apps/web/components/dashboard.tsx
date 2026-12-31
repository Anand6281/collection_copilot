import { currentStage, daysOverdue, dueText, formatMoney, STAGE_NAMES, type Customer, type Draft, type Invoice, type ReminderSettings } from "@app/core";
import Link from "next/link";
import { DraftButton, type DraftAction } from "./draft-button.tsx";
import { SubmitButton } from "./submit-button.tsx";

type Action = (form: FormData) => Promise<void>;
export interface DashboardProps {
  invoices: Invoice[]; drafts: Draft[]; customers: Record<string, Customer>; reminders: ReminderSettings; now: Date; demo: boolean;
  onDraft: DraftAction; onApprove: Action; onDismiss: Action; onPaid: Action;
}
const DONE: Partial<Record<Draft["status"], string>> = { sent: "Email sent", sending: "Check Sent Items", failed: "Check Sent Items" };

export function Dashboard({ invoices, drafts, customers, reminders, now, demo, onDraft, onApprove, onDismiss, onPaid }: DashboardProps) {
  const pending = drafts.filter((d) => d.status === "pending");
  const stuck = drafts.filter((d) => d.status === "failed" || d.status === "sending");
  const overdue = invoices.filter((i) => i.status === "open" && daysOverdue(i.dueDate, now) > 0);
  const open = invoices.filter((i) => i.status === "open").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const late = open.filter((i) => overdue.includes(i)), upcoming = open.filter((i) => !overdue.includes(i));
  const totals = Map.groupBy(overdue, (i) => i.currency);
  const card = (i: Invoice) => {
    const customer = customers[i.customerId], days = daysOverdue(i.dueDate, now), stage = currentStage(i, now, reminders.auto ? reminders : undefined);
    const mine = pending.filter((d) => d.invoiceId === i.id), current = drafts.find((d) => d.invoiceId === i.id && d.stage === stage);
    return <article key={i.id} aria-label={`${i.number}, ${customer?.name ?? "Unknown customer"}`} className="invoice" data-stage={days <= 0 ? "none" : stage ?? "friendly"}>
      <div className="line">
        <div className="who"><h2><Link href={`/invoices/${i.id}`}>{customer?.name ?? "Unknown customer"}</Link></h2><p className="muted">{i.number} · <Link href={`/invoices/${i.id}`}>Ask a question</Link></p></div>
        <p className="late"><span className="chip">{dueText(days)}</span></p>
        <p className="amount">{formatMoney(i.amountDue, i.currency)}</p>
        <div className="do">{current?.status === "dismissed" && <p className="muted">Draft dismissed</p>}
          {stage && (!current || current.status === "dismissed") && i.amountDue > 0 ? <DraftButton id={i.id} action={onDraft} />
          : <p className="muted">{current?.status === "pending" ? "Ready to review" : current && DONE[current.status]}</p>}
          {i.manual && <details><summary>Mark as paid</summary><form action={onPaid}><input type="hidden" name="id" value={i.id} /><SubmitButton busy="Saving…" quiet>Yes, it is paid</SubmitButton></form></details>}</div>
      </div>
      {mine.map((d) => <div key={d.id} className="mail">
        {d.needsHuman && <p className="flag"><strong>Needs a person.</strong> {d.reason}</p>}
        <dl><div><dt>To</dt><dd>{customer?.email ?? "No email address"}</dd></div><div><dt>Type</dt><dd>{STAGE_NAMES[d.stage]}</dd></div></dl>
        <h3>{d.subject}</h3>
        <p className="body">{d.body}</p>
        <div className="row">
          <form action={onApprove}><input type="hidden" name="id" value={d.id} /><SubmitButton busy="Sending…">{d.needsHuman ? "Send anyway" : "Send email"}</SubmitButton></form>
          <form action={onDismiss}><input type="hidden" name="id" value={d.id} /><SubmitButton busy="Dismissing…" quiet>Dismiss</SubmitButton></form>
        </div>
      </div>)}
    </article>;
  };
  return <main>
    {demo && <p className="demo">Demo mode: sample data, no emails are sent.</p>}
    <div className="top"><h1>Overdue invoices</h1><Link href="/invoices/new" className="button">Add invoice</Link></div>
    <div className="summary">
      <p className="total">{overdue.length ? [...totals].map(([c, list]) => formatMoney(list.reduce((n, i) => n + i.amountDue, 0), c)).join(" + ") : "Nothing overdue"}</p>
      <p className="muted">{overdue.length} {overdue.length === 1 ? "invoice" : "invoices"} late · <strong>{pending.length} {pending.length === 1 ? "email" : "emails"} to review</strong></p>
      <p className="muted">Automatic reminders are {reminders.auto ? "on" : "off"}. <Link href="/settings">{reminders.auto ? "Change" : "Set up"}</Link></p>
    </div>

    {stuck.length > 0 && <section className="alert" role="alert">
      <h2>Check these emails</h2>
      <p>They may not have been sent. Look in Sent Items before contacting the customer again.</p>
      <ul>{stuck.map((d) => <li key={d.id}>{d.subject}</li>)}</ul>
    </section>}

    {!late.length && <div className="empty"><h2>No late invoices</h2><p>{open.length ? "Invoices move here once they are past due." : "Add an invoice and we will tell you when it is late."}</p></div>}
    {late.map(card)}
    {upcoming.length > 0 && <section aria-labelledby="upcoming"><h2 id="upcoming" className="later">Not due yet</h2>{upcoming.map(card)}</section>}
  </main>;
}
