import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form.tsx";
import { AuthPage } from "@/components/auth-page.tsx";
import { SubmitButton } from "@/components/submit-button.tsx";
import { nameCompany, signOut } from "@/lib/account-actions.ts";
import { isDemo } from "@/lib/env.ts";
import { userClient } from "@/lib/supabase.ts";

export const dynamic = "force-dynamic";

/** For a signed-in user who does not belong to a company yet. */
export default async function Welcome() {
  if (isDemo()) redirect("/");
  const db = await userClient(), claims = (await db.auth.getClaims()).data?.claims;
  if (!claims) redirect("/login");
  if ((await db.from("members").select("org_id").limit(1).maybeSingle().throwOnError()).data) redirect("/");
  const company = claims.user_metadata?.company;
  return <AuthPage title="Name your company" lede="Your account is ready. This is the last step.">
    <ActionForm action={nameCompany} label="Create company" busy="Creating…">
      <label>Company name<input name="company" autoComplete="organization" required maxLength={120} defaultValue={typeof company === "string" ? company : ""} /></label>
    </ActionForm>
    <form action={signOut} className="switch"><SubmitButton busy="Signing out…" quiet>Sign out</SubmitButton></form>
  </AuthPage>;
}
