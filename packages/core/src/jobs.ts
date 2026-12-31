import { needsFollowUp } from "./rules.ts";
import type { ReminderSchedule } from "./schedule.ts";
import type { Customer, DraftContent, Invoice, Stage, Store } from "./types.ts";

export type Drafter = (input: { invoice: Invoice; stage: Stage; store: Store; now: Date }) =>
  Promise<DraftContent & { costUsd: number }>;

type Todo = { invoice: Invoice; stage: Stage };
async function draftAndSave(store: Store, draft: Drafter, { invoice, stage }: Todo, now: Date) {
  const { subject, body, needsHuman, reason, costUsd } = await draft({ invoice, stage, store, now });
  await store.addDraft({ invoiceId: invoice.id, stage, subject, body, needsHuman, reason, costUsd });
  return needsHuman;
}

/** Drafts one invoice, when a person asks. A dismissed draft is replaced. Any other draft for this stage stays, and nothing is spent. */
export async function draftFollowUp(store: Store, invoiceId: string, draft: Drafter, now = new Date(), schedule?: ReminderSchedule) {
  const drafts = await store.drafts();
  const todo = needsFollowUp(await store.invoices(), drafts.filter((d) => d.status !== "dismissed"), now, schedule).find((t) => t.invoice.id === invoiceId);
  if (!todo) return "not-needed" as const;
  const old = drafts.find((d) => d.invoiceId === invoiceId && d.stage === todo.stage);
  if (old) {
    const next = await draft({ ...todo, store, now });
    await store.redraft(old.id, { ...next, costUsd: old.costUsd + next.costUsd });
  } else await draftAndSave(store, draft, todo, now);
  return "drafted" as const;
}

/** Drafts follow-ups. One bad invoice never blocks the rest, but it still fails the job so monitoring alerts. */
export async function runFollowUps(store: Store, draft: Drafter, now = new Date(), limit = 25) {
  const todo = needsFollowUp(await store.invoices(), await store.drafts(), now).slice(0, limit);
  const errors: Error[] = [];
  let created = 0;
  for (const item of todo) {
    try {
      await draftAndSave(store, draft, item, now);
      created++;
    } catch (cause) {
      errors.push(new Error(`Draft failed for ${item.invoice.number}`, { cause }));
    }
  }
  if (errors.length) throw new AggregateError(errors, `${errors.length} of ${todo.length} follow-ups failed`);
  return { created };
}

export interface Outbox {
  sendEmail(to: string, subject: string, body: string): Promise<void>;
  logToCrm(email: string, mail: { subject: string; body: string }): Promise<void>;
  onCrmError(error: unknown): void;
}

/** Runs only after a person approves. The claim means a double click cannot send twice. */
export async function approveDraft(store: Store, id: string, out: Outbox) {
  const draft = await store.claimDraft(id);
  if (!draft) return "already-handled" as const;
  let customer: Customer | null;
  try {
    const invoice = (await store.invoices()).find((i) => i.id === draft.invoiceId);
    if (invoice?.status !== "open") throw new Error("Invoice is no longer open");
    customer = await store.customer(invoice.customerId);
    if (!customer?.email) throw new Error("Customer has no email address");
    await out.sendEmail(customer.email, draft.subject, draft.body);
  } catch (error) {
    await store.finishDraft(id, "failed");
    throw error;
  }
  await store.finishDraft(id, "sent");
  try { await out.logToCrm(customer.email, draft); } catch (error) { out.onCrmError(error); } // the email is already out
  return "sent" as const;
}

/**
 * Writes and sends the reminders due today, for a company that turned automatic reminders on.
 * Drafts that need a person are left to review. The claim in approveDraft means two runs cannot send twice.
 */
export async function runScheduled(store: Store, draft: Drafter, out: Outbox, schedule: ReminderSchedule, now = new Date(), limit = 25) {
  const todo = needsFollowUp(await store.invoices(), await store.drafts(), now, schedule).slice(0, limit);
  const errors: Error[] = [];
  let sent = 0, waiting = 0;
  for (const item of todo) {
    try {
      const needsHuman = await draftAndSave(store, draft, item, now);
      const saved = (await store.drafts()).find((d) => d.invoiceId === item.invoice.id && d.stage === item.stage);
      if (needsHuman || !saved || saved.needsHuman || !(await store.customer(item.invoice.customerId))?.email) { waiting++; continue; }
      if (await approveDraft(store, saved.id, out) === "sent") sent++;
    } catch (cause) {
      errors.push(new Error(`Reminder failed for ${item.invoice.number}`, { cause }));
    }
  }
  if (errors.length) throw new AggregateError(errors, `${errors.length} of ${todo.length} reminders failed`);
  return { sent, waiting };
}
