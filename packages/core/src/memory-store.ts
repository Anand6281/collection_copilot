import { STAGES, type Customer, type Draft, type DraftContent, type Invoice, type Policy, type Store } from "./types.ts";

export class MemoryStore implements Store {
  data: { customers: Customer[]; invoices: Invoice[]; policies: Policy[]; drafts: Draft[] };
  constructor(data: { customers: Customer[]; invoices: Invoice[]; policies: Policy[] }) {
    this.data = { ...data, drafts: [] };
  }
  /** Restores drafts saved with JSON.stringify. Bad data is ignored, since it can come from a browser cookie. */
  loadDrafts(raw: string | undefined) {
    try {
      const list: unknown = JSON.parse(raw ?? "[]");
      if (!Array.isArray(list)) return;
      this.data.drafts = list.filter((d): d is Draft => Boolean(d) && [d.id, d.subject, d.body, d.reason].every((x) => typeof x === "string")
        && this.data.invoices.some((i) => i.id === d.invoiceId) && STAGES.includes(d.stage)
        && ["pending", "sending", "sent", "failed", "dismissed"].includes(d.status)).slice(0, 3);
    } catch { /* start fresh */ }
  }
  async invoices() { return this.data.invoices; }
  async customer(id: string) { return this.data.customers.find((c) => c.id === id) ?? null; }
  async searchPolicies(query: string) {
    const words = query.toLowerCase().match(/[a-z]{4,}/g) ?? [];
    return this.data.policies
      .map((p) => ({ p, hits: words.filter((w) => `${p.title} ${p.body}`.toLowerCase().includes(w)).length }))
      .filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 3).map((x) => x.p);
  }
  async drafts() { return structuredClone(this.data.drafts); }
  async addDraft(d: Omit<Draft, "id" | "status">) {
    if (this.data.drafts.some((x) => x.invoiceId === d.invoiceId && x.stage === d.stage)) return;
    this.data.drafts.push({ ...d, id: crypto.randomUUID(), status: "pending" });
  }
  async redraft(id: string, { subject, body, needsHuman, reason, costUsd }: DraftContent & { costUsd: number }) {
    const d = this.data.drafts.find((x) => x.id === id && x.status === "dismissed");
    if (d) Object.assign(d, { subject, body, needsHuman, reason, costUsd, status: "pending" });
  }
  async claimDraft(id: string) {
    const d = this.data.drafts.find((x) => x.id === id && x.status === "pending");
    if (!d) return null;
    d.status = "sending";
    return structuredClone(d);
  }
  async finishDraft(id: string, status: "sent" | "failed") {
    const d = this.data.drafts.find((x) => x.id === id && x.status === "sending");
    if (d) d.status = status;
  }
  async dismissDraft(id: string) {
    const d = this.data.drafts.find((x) => x.id === id && x.status === "pending");
    if (d) d.status = "dismissed";
  }
}

export function demoStore(now = new Date()): MemoryStore {
  const due = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000).toISOString().slice(0, 10);
  const inv = (n: number, customerId: string, amountDue: number, daysAgo: number): Invoice => ({
    id: `inv-${n}`, customerId, number: `INV-${n}`, amountDue, currency: "USD", dueDate: due(daysAgo),
    status: "open", payUrl: `https://pay.example.com/INV-${n}`,
  });
  return new MemoryStore({
    customers: [
      { id: "c1", name: "Northwind Bakery", email: "ap@northwind.example", notes: "Usually pays within a week of a reminder." },
      { id: "c2", name: "Harbor Logistics", email: "billing@harbor.example", notes: "Prefers short emails." },
      { id: "c3", name: "Juniper Dental", email: "office@juniper.example", notes: "Disputes the March line item. Account manager is talking to them." },
    ],
    invoices: [inv(1041, "c1", 124_000, 3), inv(1032, "c2", 860_050, 12), inv(1017, "c3", 45_000, 30), inv(1050, "c1", 99_000, -10)],
    policies: [
      { title: "Friendly reminders", body: "First reminders assume the invoice was missed. Include the invoice number, amount and payment link." },
      { title: "Firm reminders", body: "Firm reminders state how late the invoice is and ask for a payment date." },
      { title: "Disputes", body: "If a customer disputes an invoice, a person must handle it. Flag it for a human." },
      { title: "Final reminders", body: "Final reminders stay polite. Never mention legal action, collections agencies or late fees." },
    ],
  });
}
