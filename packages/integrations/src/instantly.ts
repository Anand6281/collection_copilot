import { json, request, type Options } from "./http.ts";

/** Outreach platform: adds an approved lead to a campaign. Use {{personalization}} as the campaign's email body. */
export async function addToCampaign(c: { apiKey: string; campaignId: string }, lead: { email: string; firstName: string; company: string; website: string; body: string }, h: Omit<Options, "service"> = {}) {
  await request("https://api.instantly.ai/api/v2/leads", json(c.apiKey, {
    campaign: c.campaignId, email: lead.email, first_name: lead.firstName, company_name: lead.company, website: lead.website, personalization: lead.body, skip_if_in_workspace: true,
  }), { ...h, service: "Instantly" });
}
