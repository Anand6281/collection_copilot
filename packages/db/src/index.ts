import { demoDocs, searchDocs, searchTerms, type Doc } from "@app/core";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export async function searchOrgDocs(db: SupabaseClient, orgId: string, query: string): Promise<Doc[]> {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const { data } = await db.from("documents").select("id, title, body").eq("org_id", orgId)
    .textSearch("search", terms.join(" or "), { type: "websearch", config: "english" }).limit(5).throwOnError();
  return (data ?? []) as Doc[];
}

/** For services outside the web app. DEMO_MODE=1 searches the sample documents. */
export function serviceDocs(env = process.env): (query: string) => Promise<Doc[]> {
  if (env.DEMO_MODE === "1") return async (query) => searchDocs(demoDocs, query);
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SERVICE_ORG_ID } = env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !SERVICE_ORG_ID) throw new Error("Set DEMO_MODE=1, or SUPABASE_URL, SUPABASE_SECRET_KEY and SERVICE_ORG_ID");
  const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return (query) => searchOrgDocs(db, SERVICE_ORG_ID, query);
}
