import { ApiError, request, type Options } from "./http.ts";

/** Data vendor: company size and industry by website. Null when Apollo does not know the company. */
export async function enrichCompany(apiKey: string, domain: string, h: Omit<Options, "service"> = {}) {
  try {
    const res = await request(`https://api.apollo.io/api/v1/organizations/enrich?domain=${encodeURIComponent(domain)}`, { headers: { "x-api-key": apiKey, accept: "application/json" } }, { ...h, service: "Apollo" });
    const o = ((await res.json()) as { organization?: { estimated_num_employees?: number | null; industry?: string | null; short_description?: string | null } | null }).organization;
    return o ? { employees: o.estimated_num_employees ?? null, industry: o.industry ?? null, description: o.short_description ?? null } : null;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return null;
    throw error;
  }
}
