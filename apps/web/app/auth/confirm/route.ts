import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { createCompany } from "@/lib/account.ts";
import { isDemo } from "@/lib/env.ts";
import { userClient } from "@/lib/supabase.ts";

/** The link in the confirmation email ends up here. */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (isDemo() || !code) redirect("/login");
  const db = await userClient();
  const { data, error } = await db.auth.exchangeCodeForSession(code);
  if (error) redirect("/login?confirmed=1"); // opened in another browser: the email is confirmed, but they must sign in here
  const company = data.user.user_metadata.company;
  if (typeof company === "string") try { await createCompany(db, company); } catch (e) { Sentry.captureException(e); }
  redirect("/"); // goes on to /welcome if there is still no company
}
