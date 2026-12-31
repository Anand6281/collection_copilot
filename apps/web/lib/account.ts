import type { SupabaseClient } from "@supabase/supabase-js";

/** Safe to call twice: the database returns the user's existing company instead of making another. */
export async function createCompany(db: SupabaseClient, name: string) {
  await db.rpc("create_company", { p_name: name }).throwOnError();
}
