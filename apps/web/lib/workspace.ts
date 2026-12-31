import { demoDocs, demoLeads, MemoryLeads, searchDocs, splitDoc, type Doc, type Lead, type LeadStatus, type LeadStore, type NewLead, type Research } from "@app/core";
import { searchOrgDocs } from "@app/db";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { currentOrg } from "./store.ts";
import { adminClient } from "./supabase.ts";

const toLead = (r: Record<string, any>): Lead => ({ id: r.id, company: r.company, domain: r.domain, email: r.email, contactName: r.contact_name, status: r.status, score: r.score, research: r.research });

class SupabaseLeads implements LeadStore {
  db: SupabaseClient; orgId: string;
  constructor(db: SupabaseClient, orgId: string) { this.db = db; this.orgId = orgId; }
  async leads() {
    const { data } = await this.db.from("leads").select("*").eq("org_id", this.orgId).order("score", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }).limit(200).throwOnError();
    return (data ?? []).map(toLead);
  }
  async addLead(l: NewLead) {
    const { error } = await this.db.from("leads").insert({ org_id: this.orgId, company: l.company, domain: l.domain, email: l.email, contact_name: l.contactName });
    if (error) throw error.code === "23505" ? new Error("That email address is already on your list") : error;
  }
  async claimLead(id: string, work: "research" | "send") {
    const now = new Date(), stale = new Date(now.getTime() - 10 * 60_000).toISOString(); // research that died can restart after 10 minutes
    const update = this.db.from("leads").update({ status: work === "research" ? "researching" : "sending", claimed_at: now.toISOString() }).eq("org_id", this.orgId).eq("id", id);
    const { data } = await (work === "send" ? update.eq("status", "ready") : update.or(`status.in.(new,research_failed),and(status.eq.researching,claimed_at.lt.${stale})`))
      .select("*").maybeSingle().throwOnError();
    return data ? toLead(data) : null;
  }
  async saveResearch(id: string, research: Research, score: number) {
    await this.db.from("leads").update({ research, score, status: "ready" }).eq("org_id", this.orgId).eq("id", id).eq("status", "researching").throwOnError();
  }
  async moveLead(id: string, from: LeadStatus, to: LeadStatus) { await this.db.from("leads").update({ status: to }).eq("org_id", this.orgId).eq("id", id).eq("status", from).throwOnError(); }
}

const COOKIE = "demo-leads";
export async function currentLeads(): Promise<LeadStore> {
  const org = await currentOrg();
  if (org) return new SupabaseLeads(org.db, org.orgId);
  const store = demoLeads();
  store.load((await cookies()).get(COOKIE)?.value);
  return store;
}
export const serverLeads = (s: LeadStore): LeadStore => (s instanceof SupabaseLeads ? new SupabaseLeads(adminClient(), s.orgId) : s);
export async function saveDemoLeads(s: LeadStore) {
  if (s instanceof MemoryLeads) (await cookies()).set(COOKIE, s.save(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 86_400 });
}

export async function findDocs(query: string): Promise<Doc[]> {
  const org = await currentOrg();
  return org ? searchOrgDocs(org.db, org.orgId, query) : searchDocs(demoDocs, query);
}
export async function docTitles(): Promise<string[]> {
  const org = await currentOrg();
  if (!org) return demoDocs.map((d) => d.title);
  const { data } = await org.db.from("documents").select("title").eq("org_id", org.orgId).order("title").limit(200).throwOnError();
  return (data ?? []).map((d: { title: string }) => d.title);
}
export async function addDoc(title: string, text: string) {
  const org = await currentOrg();
  if (!org) throw new Error("Adding documents is off in the demo");
  await org.db.from("documents").insert(splitDoc(title, text).map((d) => ({ ...d, org_id: org.orgId }))).throwOnError();
}
export async function subscriptionStatus(): Promise<{ status: string; customer: string | null }> {
  const org = await currentOrg();
  if (!org) return { status: "demo", customer: null };
  const { data } = await org.db.from("subscriptions").select("status, stripe_customer_id").eq("org_id", org.orgId).maybeSingle().throwOnError();
  return { status: data?.status ?? "none", customer: data?.stripe_customer_id ?? null };
}
