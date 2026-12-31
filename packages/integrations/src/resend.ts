import { json, request, type Options } from "./http.ts";

/** Sends through Resend. Its shared test sender only delivers to the address you signed up with. */
export async function sendWithResend(c: { apiKey: string; from?: string }, mail: { to: string; subject: string; body: string }, h: Omit<Options, "service"> = {}): Promise<string> {
  const res = await request("https://api.resend.com/emails", json(c.apiKey, {
    from: c.from || "Accounts team <onboarding@resend.dev>", to: [mail.to], subject: mail.subject, text: mail.body,
  }), { ...h, service: "Resend" });
  return ((await res.json()) as { id: string }).id;
}
