import { quickBooksInvoices, refreshQuickBooks } from "@app/integrations";
import { runCron } from "@/lib/cron.ts";
import { env } from "@/lib/env.ts";
import { adminClient } from "@/lib/supabase.ts";

export const maxDuration = 300;

/** Imports the last 7 days, so missed runs catch up. Add ?days=365 for a first import. */
export const GET = (request: Request) => runCron(request, "quickbooks", "0 12 * * *", async () => {
  const days = Math.min(Number(new URL(request.url).searchParams.get("days")) || 7, 730);
  const db = adminClient(), errors: unknown[] = [];
  let imported = 0;
  const { data: rows } = await db.from("integration_tokens").select("*").eq("provider", "quickbooks").throwOnError();
  for (const row of rows ?? []) {
    try {
      const t = await refreshQuickBooks({ clientId: env("QUICKBOOKS_CLIENT_ID"), clientSecret: env("QUICKBOOKS_CLIENT_SECRET"), refreshToken: row.refresh_token });
      await db.from("integration_tokens").update({ refresh_token: t.refreshToken, updated_at: new Date().toISOString() })
        .eq("org_id", row.org_id).eq("provider", "quickbooks").throwOnError();
      for (const invoice of await quickBooksInvoices({ accessToken: t.accessToken, realmId: row.account_id, baseUrl: process.env.QUICKBOOKS_BASE_URL || undefined, since: new Date(Date.now() - days * 86_400_000) })) {
        await db.rpc("import_invoice", { p_org: row.org_id, p: invoice }).throwOnError();
        imported++;
      }
    } catch (e) { errors.push(e); }
  }
  if (errors.length) throw new AggregateError(errors, `QuickBooks import failed for ${errors.length} organisations`);
  return { imported };
});
