import { form, json, request, type Options } from "./http.ts";

export interface M365Config { tenantId: string; clientId: string; clientSecret: string; sender: string }

export async function sendMail(c: M365Config, mail: { to: string; subject: string; body: string }, h: Omit<Options, "service"> = {}) {
  const o = { ...h, service: "Microsoft 365" };
  const token = await request(`https://login.microsoftonline.com/${c.tenantId}/oauth2/v2.0/token`, { ...form({
    client_id: c.clientId, client_secret: c.clientSecret, grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default",
  }), safe: true }, o);
  const { access_token } = await token.json() as { access_token: string };
  await request(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(c.sender)}/sendMail`, json(access_token, {
    message: { subject: mail.subject, body: { contentType: "Text", content: mail.body }, toRecipients: [{ emailAddress: { address: mail.to } }] },
    saveToSentItems: true,
  }), o);
}
