"use server";
import { parseCompany, parseSignUp } from "@app/core";
import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { createCompany } from "./account.ts";
import { isDemo } from "./env.ts";
import { userClient } from "./supabase.ts";

const MESSAGES: Record<string, string> = {
  user_already_exists: "That email already has an account. Sign in instead.",
  email_exists: "That email already has an account. Sign in instead.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  email_address_invalid: "Enter a valid email address.",
  email_address_not_authorized: "This app cannot send confirmation emails to that address yet. Ask the person who runs it.",
  over_email_send_rate_limit: "Too many confirmation emails were sent. Wait an hour, then try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  signup_disabled: "New accounts are turned off. Ask the person who runs this app.",
};

export async function signUp(_: string | null, form: FormData): Promise<string | null> {
  if (isDemo()) return "Creating accounts is off in the demo.";
  let input;
  try { input = parseSignUp({ company: form.get("company"), email: form.get("email"), password: form.get("password") }); }
  catch (error) { return (error as Error).message; }
  const db = await userClient();
  const { data, error } = await db.auth.signUp({ email: input.email, password: input.password, options: { data: { company: input.company } } });
  if (error) {
    const message = MESSAGES[error.code ?? ""];
    if (!message) Sentry.captureException(error);
    return message ?? "The account could not be created. Try again.";
  }
  if (!data.session) redirect("/signup?sent=1"); // Supabase is waiting for the email to be confirmed
  try { await createCompany(db, input.company); } catch (e) { Sentry.captureException(e); } // the home page sends them to /welcome to try again
  redirect("/");
}

/** For a signed-in user who has no company yet. */
export async function nameCompany(_: string | null, form: FormData): Promise<string | null> {
  if (isDemo()) return "Creating accounts is off in the demo.";
  let company;
  try { company = parseCompany(form.get("company")); } catch (error) { return (error as Error).message; }
  try { await createCompany(await userClient(), company); }
  catch (error) { Sentry.captureException(error); return "The company could not be created. Try again."; }
  redirect("/");
}

export async function signOut() {
  if (!isDemo()) await (await userClient()).auth.signOut({ scope: "local" });
  redirect("/login");
}
