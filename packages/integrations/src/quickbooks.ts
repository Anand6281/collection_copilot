import { currencyDigits } from "@app/core";
import { form, request, type Options } from "./http.ts";
import type { ImportedInvoice } from "./stripe.ts";

type Http = Omit<Options, "service">;
const o = (h: Http): Options => ({ ...h, service: "QuickBooks" });

/** QuickBooks can replace the refresh token on every use: always save the one returned. */
export async function refreshQuickBooks(c: { clientId: string; clientSecret: string; refreshToken: string }, h: Http = {}) {
  const init = form({ grant_type: "refresh_token", refresh_token: c.refreshToken });
  init.headers.authorization = `Basic ${btoa(`${c.clientId}:${c.clientSecret}`)}`;
  const r = await (await request("https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer", init, o(h))).json() as { access_token: string; refresh_token: string };
  return { accessToken: r.access_token, refreshToken: r.refresh_token };
}

interface QboInvoice {
  Id: string; DocNumber?: string; Balance: number; DueDate?: string; TxnDate: string; CurrencyRef?: { value: string };
  CustomerRef: { value: string; name?: string }; BillEmail?: { Address?: string }; InvoiceLink?: string; MetaData: { LastUpdatedTime: string };
}

export async function quickBooksInvoices(c: { accessToken: string; realmId: string; since: Date; baseUrl?: string }, h: Http = {}): Promise<ImportedInvoice[]> {
  const out: ImportedInvoice[] = [], size = 500;
  for (let start = 1; ; start += size) {
    const query = `select * from Invoice where MetaData.LastUpdatedTime > '${c.since.toISOString()}' orderby Id startposition ${start} maxresults ${size}`;
    const url = `${c.baseUrl ?? "https://quickbooks.api.intuit.com"}/v3/company/${c.realmId}/query?query=${encodeURIComponent(query)}&minorversion=75`;
    const res = await request(url, { headers: { authorization: `Bearer ${c.accessToken}`, accept: "application/json" } }, o(h));
    const rows = ((await res.json()) as { QueryResponse: { Invoice?: QboInvoice[] } }).QueryResponse.Invoice ?? [];
    for (const i of rows) {
      const currency = i.CurrencyRef?.value ?? "USD";
      out.push({
        source: "quickbooks", externalId: i.Id, customerExternalId: i.CustomerRef.value, customerName: i.CustomerRef.name ?? "Unknown customer",
        customerEmail: i.BillEmail?.Address ?? null, number: i.DocNumber ?? i.Id, amountDue: Math.round(i.Balance * 10 ** currencyDigits(currency)),
        currency, dueDate: i.DueDate ?? i.TxnDate, status: i.Balance > 0 ? "open" : "paid", payUrl: i.InvoiceLink ?? null,
        changedAt: new Date(i.MetaData.LastUpdatedTime).toISOString(),
      });
    }
    if (rows.length < size) return out;
  }
}
