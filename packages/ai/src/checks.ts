import { formatMoney, type DraftContent, type Invoice } from "@app/core";

/** Rules checked in code, because a prompt alone cannot guarantee them. Returns problems found. */
export function checkDraft(d: DraftContent, invoice: Invoice, beforeDue = false): string[] {
  const problems: string[] = [], text = `${d.subject}\n${d.body}`, amount = formatMoney(invoice.amountDue, invoice.currency);
  if (!d.subject.trim() || d.subject.length > 120 || /[\r\n]/.test(d.subject)) problems.push("Subject must be one line of 1 to 120 characters.");
  if (d.body.length < 40 || d.body.length > 2000) problems.push("Body must be 40 to 2000 characters.");
  if (!text.includes(invoice.number)) problems.push(`Mention invoice ${invoice.number}.`);
  if (!d.body.includes(amount)) problems.push(`State the exact amount ${amount}.`);
  const figures = text.match(/[$€£¥]\s?\d[\d,]*(?:\.\d+)?/g) ?? [];
  if (figures.some((f) => f.replace(/\s/g, "") !== amount)) problems.push(`Use no amount other than ${amount}.`);
  const links = (text.match(/https?:\/\/[^\s<>)"']+/g) ?? []).map((l) => l.replace(/[.,;:!?]+$/, ""));
  if (links.some((l) => l !== invoice.payUrl)) problems.push("Use no link other than the invoice payment link.");
  if (/\b(legal action|lawyers?|attorneys?|lawsuit|sue|court|collections? agenc(?:y|ies)|late fees?)\b/i.test(text)) problems.push("Remove threats and fees.");
  if (beforeDue && /\b(overdue|past[- ]due|late)\b/i.test(text)) problems.push("The invoice is not due yet. Do not call it late, overdue or past due.");
  return problems;
}
