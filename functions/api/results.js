// Cloudflare Pages Function, available at /api/results?url=<encoded parkrun URL>.
// It is bundled and deployed automatically when this repo is imported into
// Cloudflare Pages, so no separate Worker setup is needed there.

export { default } from "../../proxy/handler.js";
