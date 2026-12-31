import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@app/core", "@app/ai", "@app/db", "@app/integrations"],
  devIndicators: false, // no developer menu on the page. Errors still show
};
export default withSentryConfig(config, { silent: !process.env.CI });
