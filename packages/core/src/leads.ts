export type LeadStatus = "new" | "researching" | "research_failed" | "ready" | "sending" | "sent" | "failed" | "dismissed";
export const INDUSTRIES = ["healthcare", "legal", "finance", "manufacturing", "retail", "technology", "other", "unknown"] as const;
export const SIGNALS = ["hiring", "expanding", "compliance", "other"] as const;

export interface Finding { kind: (typeof SIGNALS)[number]; fact: string; url: string }
export interface Research {
  industry: (typeof INDUSTRIES)[number]; employees: number | null; findings: Finding[]; subject: string; body: string; costUsd: number;
}
export interface NewLead { company: string; domain: string; email: string; contactName: string }
export interface Lead extends NewLead { id: string; status: LeadStatus; score: number | null; research: Research | null }

export interface LeadStore {
  leads(): Promise<Lead[]>;
  addLead(lead: NewLead): Promise<void>;
  /** Atomic, so two clicks cannot start the same work twice. Null when someone else has it. */
  claimLead(id: string, work: "research" | "send"): Promise<Lead | null>;
  saveResearch(id: string, research: Research, score: number): Promise<void>;
  moveLead(id: string, from: LeadStatus, to: LeadStatus): Promise<void>;
}

/** Who we sell to. Change this to fit your business. */
export const IDEAL_CUSTOMER = { minEmployees: 20, maxEmployees: 500, industries: ["healthcare", "legal", "finance", "manufacturing"], offer: "managed IT support" };

/** Claude finds facts; this code turns them into a score, so every score can be explained. */
export function scoreLead(r: Pick<Research, "industry" | "employees" | "findings">) {
  const parts: { label: string; points: number }[] = [];
  if (r.employees !== null && r.employees >= IDEAL_CUSTOMER.minEmployees && r.employees <= IDEAL_CUSTOMER.maxEmployees) parts.push({ label: "Right size", points: 40 });
  if (IDEAL_CUSTOMER.industries.includes(r.industry)) parts.push({ label: "Target industry", points: 30 });
  for (const kind of new Set(r.findings.map((f) => f.kind))) if (kind !== "other") parts.push({ label: { hiring: "Hiring", expanding: "Expanding", compliance: "Compliance needs" }[kind], points: 10 });
  return { score: parts.reduce((n, p) => n + p.points, 0), parts };
}

export function parseLead(input: { [K in keyof NewLead]: unknown }): NewLead {
  const text = (v: unknown) => String(v ?? "").trim();
  const lead = { company: text(input.company), contactName: text(input.contactName), email: text(input.email).toLowerCase(),
    domain: text(input.domain).toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, "") };
  if (!lead.company || lead.company.length > 120 || lead.contactName.length > 120) throw new Error("Enter a company name");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(lead.domain)) throw new Error("Enter a website such as example.com");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) throw new Error("Enter a valid email address");
  return lead;
}

export async function researchLead(claims: LeadStore, server: LeadStore, id: string, research: (lead: Lead) => Promise<Research>) {
  const lead = await claims.claimLead(id, "research");
  if (!lead) return "already-handled" as const;
  try {
    const found = await research(lead);
    await server.saveResearch(id, found, scoreLead(found).score);
    return "ready" as const;
  } catch (error) {
    await claims.moveLead(id, "researching", "research_failed");
    throw error;
  }
}

/** Runs only after a person approves. */
export async function sendLead(store: LeadStore, id: string, send: (lead: Lead, mail: Research) => Promise<void>) {
  const lead = await store.claimLead(id, "send");
  if (!lead) return "already-handled" as const;
  try {
    if (!lead.research) throw new Error("Lead has no email to send");
    await send(lead, lead.research);
  } catch (error) {
    await store.moveLead(id, "sending", "failed");
    throw error;
  }
  await store.moveLead(id, "sending", "sent");
  return "sent" as const;
}

export class MemoryLeads implements LeadStore {
  data: Lead[];
  constructor(leads: (NewLead & { id: string })[]) { this.data = leads.map((l) => ({ ...l, status: "new", score: null, research: null })); }
  /** Restores saved progress. Input can come from a browser cookie, so anything odd is ignored. */
  load(raw: string | undefined) {
    try {
      const saved: unknown = JSON.parse(raw ?? "[]");
      if (!Array.isArray(saved)) return;
      for (const s of saved) {
        const lead = this.data.find((l) => l.id === s?.id), r = s?.research;
        const ok = r && [r.subject, r.body].every((x) => typeof x === "string") && INDUSTRIES.includes(r.industry) && (r.employees === null || typeof r.employees === "number")
          && Array.isArray(r.findings) && r.findings.every((f: Finding) => SIGNALS.includes(f?.kind) && typeof f.fact === "string" && /^https:\/\//.test(f.url));
        if (lead && ok && ["ready", "sent", "failed", "dismissed"].includes(s.status)) Object.assign(lead, { status: s.status, research: r, score: scoreLead(r).score });
      }
    } catch { /* start fresh */ }
  }
  save() { return JSON.stringify(this.data.filter((l) => l.research).map(({ id, status, research }) => ({ id, status, research }))); }
  async leads() { return structuredClone(this.data); }
  async addLead(lead: NewLead) { if (!this.data.some((l) => l.email === lead.email)) this.data.push({ ...lead, id: crypto.randomUUID(), status: "new", score: null, research: null }); }
  async claimLead(id: string, work: "research" | "send") {
    const from = work === "research" ? ["new", "research_failed"] : ["ready"], lead = this.data.find((l) => l.id === id && from.includes(l.status));
    if (!lead) return null;
    lead.status = work === "research" ? "researching" : "sending";
    return structuredClone(lead);
  }
  async saveResearch(id: string, research: Research, score: number) {
    const lead = this.data.find((l) => l.id === id && l.status === "researching");
    if (lead) Object.assign(lead, { research, score, status: "ready" });
  }
  async moveLead(id: string, from: LeadStatus, to: LeadStatus) { const l = this.data.find((x) => x.id === id && x.status === from); if (l) l.status = to; }
}

export const demoLeads = () => new MemoryLeads([
  { id: "l1", company: "Cedar Valley Clinic", domain: "cedarvalley.example", email: "ops@cedarvalley.example", contactName: "Dana" },
  { id: "l2", company: "Brightline Law", domain: "brightline.example", email: "office@brightline.example", contactName: "Sam" },
  { id: "l3", company: "Pop & Fold Paper", domain: "popfold.example", email: "hello@popfold.example", contactName: "Lee" },
]);
