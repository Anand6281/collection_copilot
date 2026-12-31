import Link from "next/link";
import { AuthPage } from "@/components/auth-page.tsx";
import { SubmitButton } from "@/components/submit-button.tsx";
import { signIn } from "@/lib/actions.ts";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; confirmed?: string }> }) {
  const { error, confirmed } = await searchParams;
  return <AuthPage title="Sign in" lede="Welcome back.">
    {error && <p className="flag" role="alert">That email and password did not match. Try again.</p>}
    {confirmed && <p className="note" role="status">Sign in to finish setting up your account.</p>}
    <form action={signIn} className="stack">
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <SubmitButton busy="Signing in…">Sign in</SubmitButton>
    </form>
    <p className="switch">New here? <Link href="/signup">Create an account</Link></p>
  </AuthPage>;
}
