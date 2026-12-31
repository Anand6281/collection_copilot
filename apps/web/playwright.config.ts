import { defineConfig, devices } from "@playwright/test";

const watch = process.env.WATCH === "1"; // show the tests, slowly, in your own Chrome

export default defineConfig({
  testDir: "e2e", workers: 1, timeout: watch ? 120_000 : 30_000, forbidOnly: Boolean(process.env.CI), retries: 0,
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], ...(watch ? { channel: "chrome", headless: false, launchOptions: { slowMo: 900 } } : {}) } }],
  webServer: {
    command: "npx next build && npx next start -p 3100 -H 127.0.0.1", url: "http://127.0.0.1:3100", timeout: 240_000, reuseExistingServer: false,
    // Blank values win over real ones in .env.local, so tests never touch your accounts.
    env: { DEMO_MODE: "1", NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SECRET_KEY: "", ANTHROPIC_API_KEY: "", RESEND_API_KEY: "", CRON_SECRET: "e2e-only", STRIPE_SECRET_KEY: "placeholder", STRIPE_WEBHOOK_SECRET: "placeholder" },
  },
});
