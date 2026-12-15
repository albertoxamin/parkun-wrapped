// Shared proxy handler for parkrun results pages.
// Used by both the Cloudflare Pages Function (functions/api/results.js) and the
// standalone Worker (proxy/worker.js), so both deployments behave identically.
//
// It only forwards HTTPS requests to parkrun domains, so it cannot be used as
// an open proxy. A browser User-Agent is required for parkrun to serve results.

const ALLOWED_HOST = /(^|\.)parkrun\.(org\.uk|com|us|ca|com\.au|co\.nz|ie|co\.nl|com\.de|co\.at|dk|fi|it|jp|my|no|pl|se|sg|co\.za)$/;

const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const corsHeaders = (request) => ({
  "Access-Control-Allow-Origin": request.headers.get("Origin") || "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
});

const text = (body, status, request) =>
  new Response(body, { status, headers: { ...corsHeaders(request), "Content-Type": "text/plain; charset=UTF-8" } });

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(request) });
    }

    const target = new URL(request.url).searchParams.get("url");
    if (!target) return text("Missing ?url= parameter", 400, request);

    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      return text("Invalid URL", 400, request);
    }
    if (parsed.protocol !== "https:" || !ALLOWED_HOST.test(parsed.hostname)) {
      return text("Only HTTPS parkrun URLs are allowed", 403, request);
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "text/html,application/xhtml+xml",
        },
      });

      // parkrun's bot check returns a challenge page instead of results.
      // Surface a clear error rather than letting the site parse it as results.
      const body = await upstream.text();
      if (/confirm you are human|security check/i.test(body)) {
        return text("parkrun asked for a human verification. Use the offline paste option instead.", 502, request);
      }
      // parkrun blocks Cloudflare's egress IPs with HTTP 450 / Web Services Error 42.
      // Give the user an actionable message rather than the raw upstream error.
      if (upstream.status === 450 || /Web Services Error 42/i.test(body)) {
        return text("parkrun is blocking requests from Cloudflare. Use the offline paste option under Advanced options instead.", 502, request);
      }

      return new Response(body, {
        status: upstream.status,
        headers: {
          ...corsHeaders(request),
          "Content-Type": "text/html; charset=UTF-8",
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      return text(`Upstream fetch failed: ${err.message}`, 502, request);
    }
  },
};
