import { createHash, timingSafeEqual } from "node:crypto";
import * as Sentry from "@sentry/nextjs";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Checks the secret, reports start, finish and misses to Sentry, and returns 500 on failure. */
export async function runCron(request: Request, slug: string, schedule: string, job: () => Promise<unknown>) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`)))
    return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const result = await Sentry.withMonitor(slug, job, { schedule: { type: "crontab", value: schedule }, checkinMargin: 60, maxRuntime: 10, timezone: "UTC" });
    return Response.json({ ok: true, result });
  } catch (error) {
    Sentry.captureException(error, { tags: { job: slug } });
    return Response.json({ ok: false }, { status: 500 });
  } finally {
    await Sentry.flush(2000);
  }
}
