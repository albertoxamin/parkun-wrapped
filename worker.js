// Entry point for the single-Worker deployment.
// Static files are served by the ASSETS binding; /api/results is handled here.
import proxy from "./proxy/handler.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/results") {
      return proxy.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};
