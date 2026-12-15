// Standalone Cloudflare Worker entry point.
// Deploy with: npx wrangler deploy --config proxy/wrangler.toml
//
// If you deploy the site to Cloudflare Pages instead, you do not need this at
// all: functions/api/results.js is deployed automatically with the Pages site.

export { default } from "./handler.js";
