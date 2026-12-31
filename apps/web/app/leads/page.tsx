import { ActionForm } from "@/components/action-form.tsx";
import { LeadList } from "@/components/leads.tsx";
import { isDemo } from "@/lib/env.ts";
import { addLead, approveLead, dismissLead, research } from "@/lib/workspace-actions.ts";
import { currentLeads } from "@/lib/workspace.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function Leads() {
  const leads = await (await currentLeads()).leads();
  return <main>
    {isDemo() && <p className="demo">Demo mode: fictional companies, no emails are sent.</p>}
    <h1>Leads</h1><p className="lede">Research a company, see why it scored as it did, then approve the email.</p>
    <section><LeadList leads={leads} onResearch={research} onApprove={approveLead} onDismiss={dismissLead} /></section>
    {!isDemo() && <section className="panel"><h2>Add a company</h2><ActionForm action={addLead} label="Add company" busy="Adding…">
      <div className="pair"><label>Company<input name="company" required maxLength={120} /></label>
      <label>Website<input name="domain" required placeholder="example.com" /></label>
      <label>Contact name<input name="contactName" maxLength={120} /></label>
      <label>Contact email<input name="email" type="email" required /></label></div>
    </ActionForm></section>}
  </main>;
}
