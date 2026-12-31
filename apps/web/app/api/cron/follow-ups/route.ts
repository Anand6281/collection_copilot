import { runFollowUps, runScheduled } from "@app/core";
import { runCron } from "@/lib/cron.ts";
import { drafter, outbox } from "@/lib/services.ts";
import { reminderSettings, SupabaseStore } from "@/lib/store.ts";
import { adminClient } from "@/lib/supabase.ts";

export const maxDuration = 300;

export const GET = (request: Request) => runCron(request, "follow-ups", "0 13 * * *", async () => {
  const db = adminClient(), draft = drafter(), errors: unknown[] = [];
  let created = 0, sent = 0, waiting = 0;
  const { data: orgs } = await db.from("orgs").select("id").throwOnError();
  for (const org of orgs ?? []) {
    try {
      const store = new SupabaseStore(db, org.id), reminders = await reminderSettings(db, org.id);
      if (reminders.auto) { const r = await runScheduled(store, draft, outbox(), reminders); sent += r.sent; waiting += r.waiting; }
      else created += (await runFollowUps(store, draft)).created; // only drafts: a person sends them
    } catch (e) { errors.push(e); }
  }
  if (errors.length) throw new AggregateError(errors, `Follow-ups failed for ${errors.length} organisations`);
  return { created, sent, waiting };
});
