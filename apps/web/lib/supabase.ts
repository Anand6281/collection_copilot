import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env } from "./env.ts";

/** Acts as the signed-in user, so row-level security applies. */
export async function userClient() {
  const jar = await cookies();
  return createServerClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), { cookies: {
    getAll: () => jar.getAll(),
    setAll: (list) => {
      try { for (const c of list) jar.set(c.name, c.value, c.options); } catch { /* read-only in Server Components; proxy.ts refreshes */ }
    },
  } });
}

/** Skips row-level security. For jobs and webhooks only: always filter by org yourself. */
export const adminClient = () =>
  createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
