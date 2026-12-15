# 5K Wrapped

A static website that turns a runner's public parkrun results into an interactive "Wrapped" story, from a barcode number. Based on the 5K Wrapped browser extension: the original `parse.js`, `stats.js` and `story.js` are included unchanged, with a small front end (`js/app.js`).

Enter a barcode like `A9852695`, choose a country, and the site parses every result and plays the story: runs, distance, PBs, streaks, favourite course, age grades, milestones, runner type, quizzes, confetti and downloadable share cards. Parsing, stats and rendering all happen in the browser; nothing is stored on a server.

## Deploy to Cloudflare (recommended, one import)

The repo is set up as a **single Worker with static assets**. Cloudflare's Git integration runs `npx wrangler deploy` from the repo root, and the root `wrangler.toml` is already valid for that command, so there is nothing to configure.

1. Push this repo to GitHub.
2. In Cloudflare, go to **Workers & Pages → Create → Worker → Connect to Git** and select the repo.
3. Leave the build command empty and deploy.

That one import deploys both the site and the results proxy. `worker.js` serves the static files through the `ASSETS` binding and handles `/api/results?url=…`, which the front end calls automatically. `.assetsignore` keeps repository-only files (Worker code, config, README) out of the uploaded assets.

For a local preview: `npx wrangler dev`.

The `functions/api/results.js` file is also included for classic Pages deployments, where it is bundled automatically as a Pages Function serving the same endpoint. It is not used by the single-Worker setup above and is excluded from uploaded assets by `.assetsignore`.

## Optional: standalone proxy Worker

If you want only the proxy (for example to use from another site), deploy it separately with one command from the repo root:

```sh
npx wrangler deploy --config proxy/wrangler.toml
```

Then paste the Worker URL into **Advanced options → Results proxy URL** on the site. The standalone Worker and the built-in endpoint share `proxy/handler.js`, so they behave identically. The handler only allows HTTPS requests to parkrun domains and cannot be used as an open proxy.

Both fit the free Cloudflare plan: 100,000 requests/day and no charge for outbound fetches. The proxy sends a normal browser User-Agent, which parkrun needs to serve results. Parkrun currently blocks Cloudflare egress IPs with HTTP 450 / Web Services Error 42, so live lookup from a Workers deployment will show a clear error. Use the offline option below for reliable results until parkrun allows Cloudflare again.

## Deploy to GitHub Pages

This is also a plain static site with no build step. Push the files, then in the repo settings go to **Pages**, set the source to your branch (for example `main`) and the root folder. GitHub Pages has no server-side function, so results fetching falls back to public CORS proxies, which are often blocked by parkrun. For reliable results on GitHub Pages, enter a proxy URL under Advanced options or use the offline option.

## Offline option (no proxy at all)

Save your own `parkrunner/<id>/all/` results page and pick it in **Advanced options → Or paste your results page**. This makes no network request and runs entirely in your browser.

## Files

- `index.html` - page structure and form.
- `css/style.css` - landing page styles.
- `js/parse.js` - reads the results table from a page.
- `js/stats.js` - computes yearly stats and the runner type.
- `js/story.js` - renders the animated story and share cards.
- `js/app.js` - form handling, proxy selection and story launch.
- `worker.js` + `wrangler.toml` - single-Worker deployment serving site and proxy.
- `functions/api/results.js` - Pages Function for classic Pages deployments.
- `proxy/handler.js` - shared proxy logic.
- `proxy/worker.js` + `proxy/wrangler.toml` - optional standalone proxy Worker.

## Disclaimer

Independent fan project, not affiliated with parkrun. Barcode numbers are used only to retrieve public results pages.
