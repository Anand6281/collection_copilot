/** Runs the demo: sample data, no accounts, no internet. Ignores any real keys in .env.local. */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../apps/web", import.meta.url));
const next = createRequire(`${web}/package.json`).resolve("next/dist/bin/next");
const port = process.env.PORT ?? "3000";
// Values set here win over .env.local. Blank keys make sure nothing real can be called.
const blank = Object.fromEntries(["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "ANTHROPIC_API_KEY",
  "RESEND_API_KEY", "STRIPE_SECRET_KEY", "HUBSPOT_TOKEN", "NEXT_PUBLIC_SENTRY_DSN"].map((k) => [k, ""]));
const options = { cwd: web, stdio: "inherit" as const, env: { ...process.env, ...blank, DEMO_MODE: "1", NEXT_TELEMETRY_DISABLED: "1" } };

if (spawnSync(process.execPath, [next, "build"], options).status !== 0) process.exit(1);
const url = `http://localhost:${port}`;
const server = spawn(process.execPath, [next, "start", "-p", port], options).on("exit", (code) => process.exit(code ?? 0));

for (let i = 0; i < 60 && server.exitCode === null; i++) {
  if (await fetch(url).then((r) => r.ok, () => false)) {
    console.log(`\nDemo ready: ${url}\nKeep this window open. Press Ctrl+C to stop.\n`);
    if (process.platform === "win32") spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
    if (process.platform === "darwin") spawn("open", [url], { stdio: "ignore" });
    break;
  }
  await new Promise((r) => setTimeout(r, 500));
}
