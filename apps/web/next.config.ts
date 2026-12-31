import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@app/core", "@app/ai", "@app/db", "@app/integrations"],
  devIndicators: false, // no developer menu on the page. Errors still show
};
const { NEXT_PUBLIC_SENTRY_DSN: dsn, SENTRY_AUTH_TOKEN: token } = process.env; // no Sentry account, no Sentry build step
export default dsn || token ? withSentryConfig(config, { silent: !process.env.CI }) : config;
