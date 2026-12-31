import { scheduledStage, type ReminderSchedule } from "./schedule.ts";
import type { Draft, Invoice, Stage } from "./types.ts";

const DAY = 86_400_000;

export function daysOverdue(dueDate: string, now: Date): number {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((today - Date.parse(`${dueDate}T00:00:00Z`)) / DAY);
}

export function stageFor(days: number): Stage | null {
  if (days >= 21) return "final";
  if (days >= 7) return "firm";
  if (days >= 1) return "friendly";
  return null;
}

/** The reminder this invoice should get now. Follows the schedule when automatic reminders are on. */
export function currentStage(invoice: Invoice, now: Date, schedule?: ReminderSchedule): Stage | null {
  const days = daysOverdue(invoice.dueDate, now);
  return schedule ? scheduledStage(days, schedule) : stageFor(days);
}

/** Each invoice gets at most one draft per stage, so re-running the job is safe. */
export function needsFollowUp(invoices: Invoice[], drafts: Draft[], now: Date, schedule?: ReminderSchedule) {
  const done = new Set(drafts.map((d) => `${d.invoiceId}:${d.stage}`));
  return invoices.flatMap((invoice) => {
    const stage = currentStage(invoice, now, schedule);
    if (invoice.status !== "open" || invoice.amountDue <= 0 || !stage) return [];
    return done.has(`${invoice.id}:${stage}`) ? [] : [{ invoice, stage }];
  });
}

export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat("en-US", { style: "currency", currency })
    .resolvedOptions().maximumFractionDigits ?? 2;
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format(amount / 10 ** currencyDigits(currency));
}
