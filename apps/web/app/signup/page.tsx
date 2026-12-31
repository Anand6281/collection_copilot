import Link from "next/link";
import { ActionForm } from "@/components/action-form.tsx";
import { AuthPage } from "@/components/auth-page.tsx";
import { signUp } from "@/lib/account-actions.ts";

export default async function SignUp({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  if ((await searchParams).sent) return <AuthPage title="Check your email" lede="Open the link we sent you to finish creating your account. Use this same browser.">
    <p className="switch">Nothing there? Check spam. If you already have an account, <Link href="/login">sign in</Link>.</p>
  </AuthPage>;
  return <AuthPage title="Create an account" lede="This sets up a new, private space for your company.">
    <ActionForm action={signUp} label="Create account" busy="Creating…">
      <label>Company name<input name="company" autoComplete="organization" required maxLength={120} /></label>
      <label>Work email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} aria-describedby="password-hint" /></label>
      <p className="hint" id="password-hint">At least 8 characters.</p>
    </ActionForm>
    <p className="switch">Already have an account? <Link href="/login">Sign in</Link></p>
  </AuthPage>;
}
