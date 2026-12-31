"use server";
import { approveDraft, draftFollowUp } from "@app/core";
import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { drafter, outbox } from "./services.ts";
import { currentReminders, currentStore, saveDemo, serverStore } from "./store.ts";
import { userClient } from "./supabase.ts";

/** Drafts the email for one invoice. Returns a message to show, or null when it worked. */
export async function draftInvoice(_: string | null, form: FormData): Promise<string | null> {
  const store = serverStore(await currentStore()), reminders = await currentReminders();
  try { await draftFollowUp(store, String(form.get("id")), drafter(), new Date(), reminders.auto ? reminders : undefined); }
  catch (error) { Sentry.captureException(error); return "The email could not be written. Try again."; }
  await saveDemo(store);
  revalidatePath("/");
  return null;
}
export async function approve(form: FormData) {
  const store = await currentStore();
  try { await approveDraft(store, String(form.get("id")), outbox()); } catch (error) { Sentry.captureException(error); } // the page shows it as failed
  await saveDemo(store);
  revalidatePath("/");
}
export async function dismiss(form: FormData) {
  const store = await currentStore();
  await store.dismissDraft(String(form.get("id")));
  await saveDemo(store);
  revalidatePath("/");
}
export async function signIn(form: FormData) {
  const db = await userClient();
  const { error } = await db.auth.signInWithPassword({ email: String(form.get("email")), password: String(form.get("password")) });
  redirect(error ? "/login?error=1" : "/");
}
