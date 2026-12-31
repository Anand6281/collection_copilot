import type { Stage } from "./types.ts";

/** When automatic reminders go out: three before the due date, then one final reminder after it. */
export interface ReminderSchedule { before: [number, number, number]; after: number }
export interface ReminderSettings extends ReminderSchedule { auto: boolean }
export const DEFAULT_REMINDERS: ReminderSettings = { auto: false, before: [14, 7, 1], after: 1 };

/**
 * The reminder due today, if any. `days` is days overdue, so it is negative before the due date.
 * A missed day is caught up, but only by the latest reminder: a late start never sends several at once.
 */
export function scheduledStage(days: number, s: ReminderSchedule): Stage | null {
  if (days >= s.after) return "final";
  if (days > 0) return null;
  const left = -days, passed = s.before.filter((d) => left <= d).length;
  return passed ? (`upcoming_${passed}` as Stage) : null;
}

/** Checks the settings form, or throws a message that is safe to show. */
export function parseReminderSettings(input: { [K in "auto" | "first" | "second" | "third" | "after"]: unknown }): ReminderSettings {
  const day = (v: unknown) => {
    const text = String(v ?? "").trim(), n = Number(text);
    if (!/^\d{1,2}$/.test(text) || n < 1 || n > 60) throw new Error("Use whole days from 1 to 60.");
    return n;
  };
  const before: [number, number, number] = [day(input.first), day(input.second), day(input.third)], after = day(input.after);
  if (before[0] <= before[1] || before[1] <= before[2]) throw new Error("Each reminder must be closer to the due date than the one before it, such as 14, 7 and 1.");
  return { auto: input.auto === "on", before, after };
}
