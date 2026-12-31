export type InvoiceStatus = "open" | "paid" | "void" | "uncollectible";
/** upcoming_1 to upcoming_3 go out before the due date, the others after it. */
export const STAGES = ["upcoming_1", "upcoming_2", "upcoming_3", "friendly", "firm", "final"] as const;
export type Stage = (typeof STAGES)[number];
export type DraftStatus = "pending" | "sending" | "sent" | "failed" | "dismissed";

export interface Customer { id: string; name: string; email: string | null; notes: string }

export interface Invoice {
  id: string; customerId: string; number: string;
  /** Smallest currency unit: cents for USD, yen for JPY. */
  amountDue: number;
  currency: string; dueDate: string; status: InvoiceStatus; payUrl: string | null;
  /** Typed in by a person, so nothing else will report that it was paid. */
  manual?: boolean;
}

export interface DraftContent { subject: string; body: string; needsHuman: boolean; reason: string }

export interface Draft extends DraftContent {
  id: string; invoiceId: string; stage: Stage; status: DraftStatus; costUsd: number;
}

export interface Policy { title: string; body: string }

/** One organisation's data. Memory version for demo and tests, Supabase version in apps/web. */
export interface Store {
  invoices(): Promise<Invoice[]>;
  customer(id: string): Promise<Customer | null>;
  searchPolicies(query: string): Promise<Policy[]>;
  drafts(): Promise<Draft[]>;
  addDraft(d: Omit<Draft, "id" | "status">): Promise<void>;
  /** Replaces a dismissed draft with a new one to review. Does nothing if it is no longer dismissed. */
  redraft(id: string, d: DraftContent & { costUsd: number }): Promise<void>;
  /** Atomically moves pending -> sending. Null if someone else already took it. */
  claimDraft(id: string): Promise<Draft | null>;
  finishDraft(id: string, status: "sent" | "failed"): Promise<void>;
  dismissDraft(id: string): Promise<void>;
}
