import { DEFAULT_REMINDERS, demoStore, MemoryStore, type Customer, type Draft, type Invoice, type DraftContent, type Policy, type ReminderSettings, type Store } from "@app/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDemo } from "./env.ts";
import { adminClient, userClient } from "./supabase.ts";

type Row = Record<string, any>;
const toInvoice = (r: Row): Invoice => ({ id: r.id, customerId: r.customer_id, number: r.number, amountDue: Number(r.amount_due),
  currency: r.currency, dueDate: r.due_date, status: r.status, payUrl: r.pay_url, manual: r.source === "manual" });
const toDraft = (r: Row): Draft => ({ id: r.id, invoiceId: r.invoice_id, stage: r.stage, status: r.status, subject: r.subject,
  body: r.body, needsHuman: r.needs_human, reason: r.reason, costUsd: Number(r.cost_usd) });

export class SupabaseStore implements Store {
  db: SupabaseClient; orgId: string;
  constructor(db: SupabaseClient, orgId: string) { this.db = db; this.orgId = orgId; }

  /** Supabase returns at most 1000 rows per request, so read page by page. */
  private async all(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> {
    const rows: Row[] = [], size = 1000;
    for (let from = 0; ; from += size) {
      const { data, error } = await page(from, from + size - 1);
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data ?? []).length < size) return rows;
    }
  }
  /** Open invoices only. */
  async invoices() {
    return (await this.all((a, b) => this.db.from("invoices").select("*").eq("org_id", this.orgId).eq("status", "open")
      .order("due_date").order("id").range(a, b))).map(toInvoice);
  }
  async customer(id: string): Promise<Customer | null> {
    const { data } = await this.db.from("customers").select("id, name, email, notes").eq("org_id", this.orgId).eq("id", id).maybeSingle().throwOnError();
    return data;
  }
  async searchPolicies(query: string): Promise<Policy[]> {
    const words = [...new Set(query.toLowerCase().match(/[a-z]{3,}/g) ?? [])].slice(0, 12);
    if (!words.length) return [];
    const { data } = await this.db.from("policies").select("title, body").eq("org_id", this.orgId)
      .textSearch("search", words.join(" or "), { type: "websearch", config: "english" }).limit(4).throwOnError();
    return data ?? [];
  }
  /** Drafts for invoices that are still open. */
  async drafts() {
    return (await this.all((a, b) => this.db.from("drafts").select("*, invoices!inner(status)").eq("org_id", this.orgId)
      .eq("invoices.status", "open").order("created_at").order("id").range(a, b))).map(toDraft);
  }
  async addDraft(d: Omit<Draft, "id" | "status">) {
    await this.db.from("drafts").upsert({ org_id: this.orgId, invoice_id: d.invoiceId, stage: d.stage, subject: d.subject, body: d.body,
      needs_human: d.needsHuman, reason: d.reason, cost_usd: d.costUsd }, { onConflict: "invoice_id,stage", ignoreDuplicates: true }).throwOnError();
  }
  async redraft(id: string, d: DraftContent & { costUsd: number }) {
    await this.db.from("drafts").update({ subject: d.subject, body: d.body, needs_human: d.needsHuman, reason: d.reason, cost_usd: d.costUsd, status: "pending" })
      .eq("org_id", this.orgId).eq("id", id).eq("status", "dismissed").throwOnError();
  }
  private async move(id: string, from: string, to: string): Promise<Draft | null> {
    const { data } = await this.db.from("drafts").update({ status: to }).eq("org_id", this.orgId).eq("id", id).eq("status", from)
      .select("*").maybeSingle().throwOnError();
    return data ? toDraft(data) : null;
  }
  claimDraft(id: string) { return this.move(id, "pending", "sending"); }
  async finishDraft(id: string, status: "sent" | "failed") { await this.move(id, "sending", status); }
  async dismissDraft(id: string) { await this.move(id, "pending", "dismissed"); }
}

const DEMO_COOKIE = "demo-drafts";

/** Demo drafts live in the visitor's own cookie, so visitors never see each other's and no database is needed. */
export async function saveDemo(store: Store) {
  if (store instanceof MemoryStore) (await cookies()).set(DEMO_COOKIE, JSON.stringify(store.data.drafts), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 86_400 });
}

/** The signed-in user's organisation, or null in demo mode. Redirects to sign-in when there is no session, and to /welcome when there is no company. */
export async function currentOrg(): Promise<{ db: SupabaseClient; orgId: string } | null> {
  if (isDemo()) return null;
  const db = await userClient();
  if (!(await db.auth.getClaims()).data?.claims) redirect("/login");
  const { data } = await db.from("members").select("org_id").limit(1).maybeSingle().throwOnError();
  if (!data) redirect("/welcome");
  return { db, orgId: data.org_id };
}

export async function currentStore(): Promise<Store> {
  const org = await currentOrg();
  if (org) return new SupabaseStore(org.db, org.orgId);
  const store = demoStore();
  store.loadDrafts((await cookies()).get(DEMO_COOKIE)?.value);
  return store;
}

/** A company that never saved any settings gets the defaults, with automatic reminders off. */
export async function reminderSettings(db: SupabaseClient, orgId: string): Promise<ReminderSettings> {
  const { data, error } = await db.from("reminder_settings").select("auto_send, before_days, after_days").eq("org_id", orgId).maybeSingle();
  if (error?.code === "PGRST205") return DEFAULT_REMINDERS; // the table is not there yet, so nothing can have been turned on
  if (error) throw error;
  return data ? { auto: data.auto_send, before: data.before_days, after: data.after_days } : DEFAULT_REMINDERS;
}
export async function currentReminders(): Promise<ReminderSettings> {
  const org = await currentOrg();
  return org ? reminderSettings(org.db, org.orgId) : DEFAULT_REMINDERS;
}

/** Same organisation with server rights, needed to create drafts. */
export function serverStore(store: Store): Store {
  return store instanceof SupabaseStore ? new SupabaseStore(adminClient(), store.orgId) : store;
}
