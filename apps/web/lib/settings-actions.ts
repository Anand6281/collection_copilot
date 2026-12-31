"use server";
import { parseReminderSettings } from "@app/core";
import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentOrg } from "./store.ts";

export async function saveReminders(_: string | null, form: FormData): Promise<string | null> {
  let s;
  try { s = parseReminderSettings({ auto: form.get("auto"), first: form.get("first"), second: form.get("second"), third: form.get("third"), after: form.get("after") }); }
  catch (error) { return (error as Error).message; }
  const org = await currentOrg();
  if (!org) return "Automatic reminders are off in the demo.";
  const { error } = await org.db.rpc("save_reminder_settings", { p_auto: s.auto, p_before: s.before, p_after: s.after });
  if (error) { Sentry.captureException(error); return "The settings could not be saved. Try again."; }
  revalidatePath("/");
  redirect("/settings?saved=1");
}
