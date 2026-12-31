import { isEmail } from "./account.ts";
import { currencyDigits } from "./rules.ts";

/** Currencies whose amounts the draft checks can verify. */
export const INVOICE_CURRENCIES = ["USD", "EUR", "GBP"];
export interface NewInvoice { customer: string; email: string; number: string; amountDue: number; currency: string; dueDate: string; payUrl: string | null }

/** Reads "1,240.50" as 124050 cents. Refuses anything unclear, such as "800,50", instead of guessing. */
export function parseAmount(value: string, currency: string): number {
  const text = value.trim().replace(/^[$€£]\s?/, ""), digits = currencyDigits(currency);
  const match = /^(\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.(\d+))?$/.exec(text), cents = match?.[2] ?? "";
  const amount = match && cents.length <= digits ? Number(match[1]!.replace(/,/g, "") + cents.padEnd(digits, "0")) : 0;
  if (!amount) throw new Error("Enter the amount like 800 or 1,240.50.");
  return amount;
}

/** Checks the Add invoice form, or throws a message that is safe to show. */
export function parseInvoice(input: { [K in "customer" | "email" | "number" | "amount" | "currency" | "dueDate" | "payUrl"]: unknown }): NewInvoice {
  const text = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ");
  const customer = text(input.customer), email = text(input.email).toLowerCase(), number = text(input.number);
  const currency = text(input.currency), dueDate = text(input.dueDate), link = text(input.payUrl);
  if (!customer || customer.length > 120) throw new Error("Enter a customer name of up to 120 characters.");
  if (!isEmail(email)) throw new Error("Enter a valid customer email address.");
  if (!number || number.length > 50) throw new Error("Enter an invoice number of up to 50 characters.");
  if (!INVOICE_CURRENCIES.includes(currency)) throw new Error("Choose a currency from the list.");
  const amountDue = parseAmount(String(input.amount ?? ""), currency);
  const time = /^20\d\d-\d\d-\d\d$/.test(dueDate) ? Date.parse(`${dueDate}T00:00:00Z`) : NaN;
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== dueDate) throw new Error("Enter a valid due date.");
  if (link && (!URL.canParse(link) || !/^https:\/\/\S+$/.test(link))) throw new Error("The payment link must start with https://");
  return { customer, email, number, amountDue, currency, dueDate, payUrl: link || null };
}
