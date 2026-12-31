export interface SignUp { company: string; email: string; password: string }

export const isEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Cleans a company name, or throws a message that is safe to show. */
export function parseCompany(value: unknown): string {
  const company = String(value ?? "").trim();
  if (!company || company.length > 120) throw new Error("Enter a company name of up to 120 characters.");
  return company;
}
/** Checks the sign-up form, or throws a message that is safe to show. The password is never changed. */
export function parseSignUp(input: Record<keyof SignUp, unknown>): SignUp {
  const company = parseCompany(input.company), email = String(input.email ?? "").trim().toLowerCase(), password = String(input.password ?? "");
  if (!isEmail(email)) throw new Error("Enter a valid email address.");
  if (password.length < 8 || password.length > 72) throw new Error("Use a password of 8 to 72 characters.");
  return { company, email, password };
}
