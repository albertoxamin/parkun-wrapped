# 5K Wrapped

A static website that turns a runner's public parkrun results into an interactive "Wrapped" story, from a barcode number. Based on the 5K Wrapped browser extension: the original `parse.js`, `stats.js` and `story.js` are included unchanged, with a small front end (`js/app.js`).

Enter a barcode like `A9852695`, choose a country, and the site parses every result and plays the story: runs, distance, PBs, streaks, favourite course, age grades, milestones, runner type, quizzes, confetti and downloadable share cards. Parsing, stats and rendering all happen in the browser; nothing is stored on a server.

## Deploy to Cloudflare Pages (recommended, one import)

1. Push this repo to GitHub.
2. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git** and select the repo.
3. Leave the **build command empty**. The build output directory comes from `wrangler.toml` (`pages_build_output_dir = "."`), so there is nothing else to configure.
4. Deploy.

That single import gives you both the site and the results proxy: the Pages Function at `functions/api/results.js` is bundled automatically, and the front end calls `/api/results?url=…` on its own origin. No API keys, no environment variables, no separate Worker.

For a local preview: `npx wrangler pages dev .`

## Optional: standalone Worker instead

If you prefer a separate Worker (for example to use the proxy from another site), deploy the included config with one command from the repo root:

```sh
npx wrangler deploy --config proxy/wrangler.toml
```

Then paste the Worker URL into **Advanced options → Results proxy URL** on the site. The Worker and the Pages Function share the same handler (`proxy/handler.js`), so they behave identically. The Worker only allows HTTPS requests to parkrun domains and cannot be used as an open proxy.

Both fit the free Cloudflare plan: 100,000 requests/day and no charge for outbound fetches. The proxy sends a normal browser User-Agent, which parkrun needs to serve results. If parkrun ever shows a human-verification page, use the offline option below.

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
- `functions/api/results.js` - Cloudflare Pages Function serving `/api/results`.
- `proxy/handler.js` - shared proxy logic.
- `proxy/worker.js` + `proxy/wrangler.toml` - optional standalone Worker.

## Disclaimer

Independent fan project, not affiliated with parkrun. Barcode numbers are used only to retrieve public results pages.
