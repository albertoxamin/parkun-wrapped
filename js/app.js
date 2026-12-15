// Static front-end for 5K Wrapped.
// Reads a runner's public "all results" page, parses it with parse.js, computes stats with
// stats.js and plays the story from story.js. Everything runs in the browser; there is no
// server and no account. parkrun does not send CORS headers, so a configurable proxy is
// used to read the page. Alternatively the user can supply the saved HTML file directly.
(() => {
  const SITES = [
    ["United Kingdom", "www.parkrun.org.uk"], ["Australia", "www.parkrun.com.au"], ["Austria", "www.parkrun.co.at"],
    ["Canada", "www.parkrun.ca"], ["Denmark", "www.parkrun.dk"], ["Finland", "www.parkrun.fi"], ["Germany", "www.parkrun.com.de"],
    ["Ireland", "www.parkrun.ie"], ["Italy", "www.parkrun.it"], ["Japan", "www.parkrun.jp"], ["Malaysia", "www.parkrun.my"],
    ["Netherlands", "www.parkrun.co.nl"], ["New Zealand", "www.parkrun.co.nz"], ["Norway", "www.parkrun.no"], ["Poland", "www.parkrun.pl"],
    ["Singapore", "www.parkrun.sg"], ["South Africa", "www.parkrun.co.za"], ["Sweden", "www.parkrun.se"], ["United States", "www.parkrun.us"],
    ["Elsewhere", "www.parkrun.com"],
  ];

  // Proxy order. {url} is replaced with the encoded results URL; otherwise the encoded
  // URL is appended. On Cloudflare Pages, /api/results is served by the Pages Function
  // included in this repo, so it works with no configuration. GitHub Pages has no such
  // endpoint, so we fall back to public proxies (which are often blocked).
  const PROXIES = [
    "/api/results?url=",
    "https://corsproxy.io/?url={url}",
    "https://api.allorigins.win/raw?url={url}",
  ];

  const $ = (id) => document.getElementById(id);
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const fmtTime = (s) => {
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  };

  for (const [name, host] of SITES) $("country").add(new Option(name, host));
  $("country").value = get("site") || SITES[0][1];
  $("barcode").value = get("barcode") || "";
  $("proxy").value = get("proxy") || "";

  let page = null;      // { name, firstName, athleteId, runs }
  let currentYear = null;

  function showStatus(text) {
    $("status-text").textContent = text;
    $("status").hidden = false;
  }
  function hideStatus() { $("status").hidden = true; }
  function showError(msg) { $("error").textContent = msg; }
  function clearError() { $("error").textContent = ""; }

  async function fetchViaProxies(url) {
    const custom = $("proxy").value.trim();
    const templates = custom ? [custom, ...PROXIES] : PROXIES;
    const encoded = encodeURIComponent(url);
    let lastErr = null;
    for (const t of templates) {
      const target = t.includes("{url}") ? t.replace("{url}", encoded) : t + encoded;
      try {
        const res = await fetch(target, { cache: "no-store" });
        if (!res.ok) {
          const detail = (await res.text()).trim();
          throw new Error(detail && detail.length < 300 ? detail : `proxy returned ${res.status}`);
        }
        const text = await res.text();
        if (!text || !/<table/i.test(text)) throw new Error("no results table in response");
        return text;
      } catch (err) { lastErr = err; }
    }
    throw new Error(`Could not fetch results (${lastErr ? lastErr.message : "unknown error"}). Deploy this repo to Cloudflare Pages for a built-in proxy, or paste a proxy URL / saved results page under Advanced options.`);
  }

  function parseFromText(html, url) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const parsed = FKW.parsePage(doc, url);
    if (!parsed.runs.length) throw new Error("No parkrun results found on that page. Check the barcode number and country.");
    return parsed;
  }

  function renderSummary() {
    if (!page || !currentYear) return;
    const s = FKW.stats(page.runs, currentYear);
    if (!s) { $("result").hidden = true; return; }
    $("runner-name").textContent = page.name || `Athlete ${page.athleteId || ""}`;
    $("result-title").textContent = `Your ${currentYear}, in a story`;
    const stats = [
      ["Runs", s.count],
      ["Kilometres", s.km.toLocaleString("en-GB")],
      ["Fastest", s.fastest ? fmtTime(s.fastest.secs) : "–"],
      ["Longest streak", s.streak >= 2 ? `${s.streak} weeks` : "–"],
      ["Home course", s.home || "–"],
      ["Runner type", `${s.type.emoji} ${s.type.name.replace(/^The /, "")}`],
    ];
    $("quick-stats").innerHTML = stats.map(([label, value]) =>
      `<div class="stat"><span>${label}</span><strong>${escapeHtml(String(value))}</strong></div>`).join("");
    $("result").hidden = false;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  const years = () => FKW.yearsIn(page.runs);
  function playStory() {
    if (!page) return;
    FKW.storyOpen = false; // allow replay after closing
    FKW.openStory(page, currentYear);
  }

  $("find-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();
    let id = $("barcode").value.trim().replace(/^a/i, "");
    if (!/^\d{1,10}$/.test(id)) {
      showError("That should be the number on your barcode, like A1234567.");
      return;
    }
    const host = $("country").value;
    set("barcode", id);
    set("site", host);
    set("proxy", $("proxy").value.trim());

    const file = $("htmlfile").files && $("htmlfile").files[0];
    const url = `https://${host}/parkrunner/${id}/all/`;
    $("go").disabled = true;
    try {
      showStatus(file ? "Reading your saved results page…" : "Fetching your results…");
      const html = file ? await file.text() : await fetchViaProxies(url);
      page = parseFromText(html, url);
      currentYear = FKW.defaultYear(page.runs);
      renderSummary();
      hideStatus();
      playStory();
    } catch (err) {
      hideStatus();
      $("result").hidden = true;
      showError(err.message || "Something went wrong.");
    } finally {
      $("go").disabled = false;
    }
  });

  $("replay").addEventListener("click", playStory);
})();
