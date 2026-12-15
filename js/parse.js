// Reads the runner's own "all results" page, the one they opened themselves. Nothing is fetched.
// Columns are found by what is in them (dates, times, percentages), not by header text, so the
// page works in every language parkrun publishes it in.
(() => {
  const FKW = (globalThis.FKW ||= {});

  const DMY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
  const YMD = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/;
  const TIME = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/;
  const clean = (s) => (s || "").replace(/[\s ]+/g, " ").trim();
  const pad = (n) => String(n).padStart(2, "0");

  function toDate(text) {
    const t = clean(text);
    let m = t.match(DMY);
    if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    m = t.match(YMD);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    return null;
  }

  function toSecs(text) {
    const m = clean(text).match(TIME);
    if (!m) return null;
    return (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]);
  }

  // The column where most rows hold what `test` accepts.
  function column(rows, test, from = 0) {
    const width = Math.max(...rows.map((r) => r.length));
    let best = -1, bestHits = 0;
    for (let i = from; i < width; i++) {
      const hits = rows.filter((r) => r[i] && test(r[i])).length;
      if (hits > bestHits) { best = i; bestHits = hits; }
    }
    return bestHits >= rows.length * 0.8 ? best : -1;
  }

  function readTable(table) {
    const trs = [...table.querySelectorAll("tr")].filter((tr) => tr.querySelectorAll("td").length >= 5);
    if (trs.length === 0) return [];
    const cells = trs.map((tr) => [...tr.querySelectorAll("td")]);
    const texts = cells.map((r) => r.map((td) => clean(td.textContent)));
    const dateCol = column(texts, (t) => toDate(t) !== null);
    if (dateCol < 0) return [];
    const timeCol = column(texts, (t) => toSecs(t) !== null, dateCol + 1);
    if (timeCol < 0) return [];
    const posCol = column(texts, (t) => /^\d+$/.test(t), dateCol + 1);
    const ageCol = column(texts, (t) => /^\d{1,3}([.,]\d+)?\s?%$/.test(t), timeCol + 1);
    const runs = [];
    cells.forEach((row, i) => {
      const t = texts[i];
      const date = toDate(t[dateCol]);
      const secs = toSecs(t[timeCol]);
      if (!date || secs === null) return;
      const link = row[0].querySelector("a[href]");
      // Position is the whole-number column just before the time; run number sits before it.
      const pos = timeCol - 1 > dateCol && /^\d+$/.test(t[timeCol - 1]) ? Number(t[timeCol - 1]) : (posCol >= 0 ? Number(t[posCol]) : null);
      runs.push({
        event: t[0],
        eventUrl: link ? link.href : null,
        date,
        secs,
        pos: Number.isFinite(pos) && pos > 0 ? pos : null,
        ageGrade: ageCol >= 0 ? parseFloat(t[ageCol].replace(",", ".")) || null : null,
      });
    });
    return runs;
  }

  function readName(doc) {
    const heads = [...doc.querySelectorAll("h1, h2, h3")];
    const head = heads.find((h) => /\(A?\d{3,}\)/.test(h.textContent)) || null;
    if (!head) return { name: "", firstName: "" };
    const name = clean(head.textContent.replace(/\(A?\d+\)/, ""));
    // parkrun writes the surname in capitals: "Daniel LYNESS", "Anne-Marie VAN DER BERG".
    const words = name.split(" ");
    const first = [];
    for (const w of words) {
      if (first.length && w.length > 1 && w === w.toUpperCase() && /\p{L}/u.test(w)) break;
      first.push(w);
    }
    return { name, firstName: first.join(" ") || words[0] || "" };
  }

  FKW.parsePage = function parsePage(doc = document, url = location.href) {
    let runs = [];
    for (const table of doc.querySelectorAll("table")) {
      const r = readTable(table);
      if (r.length > runs.length) runs = r;
    }
    // Same run listed twice (sortable copies of a table): keep one.
    const seen = new Set();
    runs = runs.filter((r) => {
      const k = `${r.date}|${r.event}|${r.secs}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    runs.sort((a, b) => a.date.localeCompare(b.date));
    const id = (String(url).match(/\/parkrunner\/(\d+)/) || [])[1] || null;
    return { ...readName(doc), athleteId: id, runs };
  };

  FKW._test = { toDate, toSecs };
})();
