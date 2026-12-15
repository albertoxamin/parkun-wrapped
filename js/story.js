// The story itself: full-screen slides in a closed shadow root, so the page's CSS can't reach in
// and ours can't leak out. Text from the page (names, course names) is always escaped.
(() => {
  const FKW = (globalThis.FKW ||= {});
  const SLIDE_MS = 6500;
  const FONT = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
  const INK = "#141414", PAPER = "#f3efe6", LIME = "#c6f432", TOMATO = "#ff5a36", BLUE = "#2f5bff", PINK = "#ff9ccf", PINE = "#0f6b4f";
  const PALETTES = [
    { bg: INK, fg: PAPER, ac: LIME },
    { bg: TOMATO, fg: INK, ac: INK },
    { bg: BLUE, fg: PAPER, ac: LIME },
    { bg: LIME, fg: INK, ac: "#1d3bd1" },
    { bg: PAPER, fg: INK, ac: "#c8361a" },
    { bg: PINE, fg: PAPER, ac: LIME },
    { bg: PINK, fg: INK, ac: INK },
  ];
  const SUN = "#ffd23f";
  const CONFETTI = [LIME, TOMATO, BLUE, PINK, PAPER, SUN];
  // Card colours: each runner type always gets the same one.
  const CARD_COLOURS = [[TOMATO, INK], [BLUE, PAPER], [LIME, INK], [PINK, INK], [PINE, PAPER], [SUN, INK]];
  const cardColour = (name) => CARD_COLOURS[[...name].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) >>> 0, 7) % CARD_COLOURS.length];
  // What the slot machine flicks through before it lands.
  const DECOYS = ["🔥 The Unstoppable", "⚡ The PB Machine", "🧭 The Course Collector", "🏡 The Local Legend", "🎄 The Festive Fanatic",
    "🚀 The Glow-Up", "⏱️ The Metronome", "🏆 The Podium Hunter", "🍷 The Fine Wine", "🌦️ The All-Weather Warrior",
    "🎢 The Rollercoaster", "☀️ The Summer Fling", "❄️ The Winter Warrior", "🎬 The Cameo", "☕ The Saturday Regular"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const time = (secs) => {
    const h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60, s = String(secs % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
  };
  const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const ordinal = (n) => {
    const t = n % 100, o = n % 10;
    return `${n}${t >= 11 && t <= 13 ? "th" : o === 1 ? "st" : o === 2 ? "nd" : o === 3 ? "rd" : "th"}`;
  };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const km = (n) => n.toLocaleString("en-GB");
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);

  // Three answers for "how many?": the real one and two believable wrong ones, smallest first.
  function countOptions(n) {
    const set = new Set([n]);
    for (const c of [Math.round(n * 0.6), Math.round(n * 1.45), Math.round(n * 0.8), Math.round(n * 1.25), n + 2, n + 5]) {
      if (set.size === 3) break;
      if (c >= 1 && c !== n) set.add(c);
    }
    return [...set].sort((a, b) => a - b);
  }

  // The year as one square per week: ran, missed, still to come. `mode` "streak" lights only the streak.
  function weekGrid(s, mode) {
    const cells = s.grid.map((c, k) => {
      const cls = c.future ? "future" : mode === "streak" ? (c.streak ? "on" : c.ran ? "dim" : "") : c.ran ? "on" : "";
      return `<i class="${cls}" style="--k:${k}"></i>`;
    }).join("");
    return `<div class="weeks" aria-hidden="true">${cells}</div>`;
  }

  // A slide is { html } or, for a guess, { quiz, reveal(reaction) }. `fx: "confetti"` celebrates it.
  function buildSlides(s, who) {
    const out = [];
    const first = who.firstName ? `${esc(who.firstName)}, here's` : "Here's";
    out.push({ html: `
      <p class="eyebrow">5K Wrapped</p>
      <p class="big" data-count="${s.year}" data-plain>${s.year}</p>
      <p class="lead">${first} your year of Saturday mornings.</p>
      <p class="sub hint">Tap to start</p>` });

    const marathons = Math.floor(s.km / 42.195), everests = Math.floor(s.km / 8.849);
    const far = marathons >= 1 ? `That's ${plural(marathons, "marathon", "marathons")}, or ${plural(everests, "Everest", "Everests")} stacked up.` : everests >= 1 ? `That's ${plural(everests, "Everest", "Everests")} stacked up.` : "";
    const options = countOptions(s.count);
    out.push({
      quiz: {
        eyebrow: "Quick guess",
        question: `How many parkruns did you do in ${s.year}?`,
        options: options.map(String),
        answer: options.indexOf(s.count),
        react: (k) => options[k] === s.count ? "Spot on! 🎯" : options[k] < s.count ? "More than you thought! 💪" : "A few less, but they all count 😅",
      },
      reveal: (reaction) => `
        <p class="eyebrow">${reaction || "You showed up"}</p>
        <p class="big" data-count="${s.count}">${s.count}</p>
        <p class="lead">${s.count === 1 ? "parkrun" : "parkruns"}, ${km(s.km)} km</p>
        <p class="sub">${far} You ran on ${s.weeksRun} of the year's ${s.saturdays} Saturdays:</p>
        ${weekGrid(s, "all")}`,
    });

    if (s.streak >= 3) out.push({ html: `
      <p class="eyebrow">Your longest streak 🔥</p>
      <p class="big" data-count="${s.streak}">${s.streak}</p>
      <p class="lead">weeks in a row</p>
      <p class="sub">From ${day(s.streakFrom)} to ${day(s.streakTo)}. Not one Saturday off.</p>
      ${weekGrid(s, "streak")}` });

    if (s.gap && s.gap.weeks >= 3) out.push({ html: `
      <p class="eyebrow">Longest break 🛋️</p>
      <p class="big" data-count="${s.gap.weeks}">${s.gap.weeks}</p>
      <p class="lead">Saturdays off in a row</p>
      <p class="sub">Between ${day(s.gap.from)} and ${day(s.gap.to)}. Holiday, injury or lie-ins? We won't ask.</p>` });

    if (s.count >= 4) {
      const max = Math.max(...s.months);
      const bars = s.months.map((n, k) => `<span class="col${k === s.busiest ? " top" : ""}" style="--k:${k}"><em>${n || ""}</em><i style="--h:${max ? n / max : 0}"></i><b>${MONTHS[k][0]}</b></span>`).join("");
      out.push({ html: `
        <p class="eyebrow">Your busiest month</p>
        <p class="lead xl">${MONTHS[s.busiest]}</p>
        <p class="sub">${plural(s.months[s.busiest], "run", "runs")} that month. Somebody was in the zone.</p>
        <div class="chart" aria-hidden="true">${bars}</div>` });
    }

    if (s.fastest) {
      let note;
      if (s.firstYear) note = "Your best time so far.";
      else if (s.newPB) note = `A new all-time PB, ${time(s.earlierBest - s.fastest.secs)} faster than your best before ${s.year}.`;
      else note = `Your all-time best is still ${time(s.allTimeBest.secs)}, from ${s.allTimeBest.date.slice(0, 4)}. Something for next year.`;
      if (s.pbs > 1) note += ` You set ${s.pbs} PBs this year.`;
      out.push({ fx: s.newPB ? "confetti" : null, html: `
        <p class="eyebrow">Your fastest of ${s.year}${s.newPB ? ` <span class="tag">New PB</span>` : ""}</p>
        <p class="big" data-count="${s.fastest.secs}" data-time>${time(s.fastest.secs)}</p>
        <p class="lead">at ${esc(s.fastest.event)}, ${day(s.fastest.date)}</p>
        <p class="sub">${note}</p>` });
    }

    if (s.sigCount >= 3 && s.count >= 6) out.push({ html: `
      <p class="eyebrow">Your signature time</p>
      <p class="big">${s.sigMinute}:<span class="xx">xx</span></p>
      <p class="lead">${s.sigCount} of your runs were ${s.sigMinute}-something</p>
      <p class="sub">Your comfort zone. It's cosy in there.</p>` });

    if (s.slowest && s.fastest && s.count >= 5 && s.slowest.secs - s.fastest.secs >= 120) out.push({ html: `
      <p class="eyebrow">The scenic route 🐌</p>
      <p class="big" data-count="${s.slowest.secs}" data-time>${time(s.slowest.secs)}</p>
      <p class="lead">at ${esc(s.slowest.event)}, ${day(s.slowest.date)}</p>
      <p class="sub">${time(s.slowest.secs - s.fastest.secs)} slower than your fastest. Chatting? Pushing a buggy? Taking photos? It all counts.</p>` });

    if (s.earlyAvg !== null) {
      const fast = Math.min(s.earlyAvg, s.lateAvg), slow = Math.max(s.earlyAvg, s.lateAvg);
      const slowDur = 2.4 * (1 + Math.min(0.7, (slow / fast - 1) * 5));
      const dEarly = s.earlyAvg === fast ? 2.4 : slowDur, dLate = s.lateAvg === fast ? 2.4 : slowDur;
      const result = Math.abs(s.change) <= 5 ? "Photo finish! Same you, all year long."
        : s.change > 0 ? `Latest you wins by ${time(s.change)}. Training works.`
        : `Early-year you wins by ${time(-s.change)}. Rematch in ${s.year + 1}.`;
      out.push({ fx: "race", html: `
        <p class="eyebrow">Race yourself</p>
        <p class="lead xl">You vs you</p>
        <div class="race" aria-hidden="true">
          <div class="lane"><span class="who">Your first 3 runs · ${time(s.earlyAvg)}</span><i style="--d:${dEarly}s">🏃</i></div>
          <div class="lane"><span class="who">Your last 3 runs · ${time(s.lateAvg)}</span><i style="--d:${dLate}s">🏃</i></div>
        </div>
        <p class="lead result" style="animation-delay:${(0.9 + slowDur).toFixed(2)}s">${result}</p>
        <p class="sub result" style="animation-delay:${(1.1 + slowDur).toFixed(2)}s">Averages, so one lucky tailwind doesn't decide it.</p>` });
    }

    if (s.totalSecs >= 1800) {
      const h = Math.floor(s.totalSecs / 3600), mins = Math.floor(s.totalSecs / 60) % 60;
      const songs = Math.round(s.totalSecs / 210), eps = Math.floor(s.totalSecs / 1320);
      out.push({ html: `
        <p class="eyebrow">Time on the course</p>
        <p class="big mid">${h ? `${h}h ` : ""}${mins}m</p>
        <p class="lead">spent running parkrun in ${s.year}</p>
        <p class="sub">That's about ${songs} songs on your playlist${eps >= 2 ? `, or ${eps} sitcom episodes` : ""}. Time well spent.</p>` });
    }

    const homeReveal = (reaction) => `
      <p class="eyebrow">${reaction || "Your home course"}</p>
      <p class="lead xl">${esc(s.home)}</p>
      <p class="sub">${plural(s.homeCount, "time", "times")} this year${s.events > 1 ? `, out of ${plural(s.events, "course", "courses")} in all` : ""}. You could run it with your eyes closed (please don't).</p>`;
    if (s.topCourses.length >= 3) {
      const opts = shuffle(s.topCourses);
      out.push({
        quiz: {
          eyebrow: "Another one",
          question: "Which course did you run most?",
          options: opts,
          answer: opts.indexOf(s.home),
          react: (k) => opts[k] === s.home ? "Of course you knew 🏡" : "Close, but your legs say otherwise",
        },
        reveal: homeReveal,
      });
    } else out.push({ html: homeReveal(null) });

    if (!s.firstYear && s.newEvents.length >= 2) {
      const shown = s.newEvents.slice(0, 5).map(esc).join(", ");
      const more = s.newEvents.length > 5 ? ` and ${s.newEvents.length - 5} more` : "";
      out.push({ html: `
        <p class="eyebrow">New to you 🧭</p>
        <p class="big" data-count="${s.newEvents.length}">${s.newEvents.length}</p>
        <p class="lead">courses you ran for the first time</p>
        <p class="sub">${shown}${more}.</p>` });
    }

    if (s.bestPlace) {
      const grade = s.avgGrade ? ` Average age grade ${s.avgGrade.toFixed(1)}%${s.bestGrade && s.bestGrade.ageGrade - s.avgGrade >= 0.5 ? `, best ${s.bestGrade.ageGrade.toFixed(1)}%` : ""}.` : "";
      out.push({ html: `
        <p class="eyebrow">Your best finish${s.bestPlace.pos <= 3 ? " 🏆" : ""}</p>
        <p class="big">${ordinal(s.bestPlace.pos)}</p>
        <p class="lead">at ${esc(s.bestPlace.event)}, ${day(s.bestPlace.date)}</p>
        <p class="sub">${s.avgPlace ? `Usually around ${ordinal(s.avgPlace)}.` : ""}${grade}</p>` });
    }

    const m = s.milestones.at(-1);
    if (m) out.push({ fx: "confetti", html: `
      <p class="eyebrow">Milestone 🏅</p>
      <p class="big" data-count="${m.count}">${m.count}</p>
      <p class="lead">runs, all time</p>
      <p class="sub">Number ${m.count} came at ${esc(m.run.event)} on ${day(m.run.date)}.${s.milestones.length > 1 ? ` You passed ${s.milestones.slice(0, -1).map((x) => x.count).join(" and ")} this year too.` : ""}</p>` });
    else if (s.firstYear) out.push({ fx: "confetti", html: `
      <p class="eyebrow">Your first year 🌱</p>
      <p class="lead xl">${day(s.firstRun.date)}</p>
      <p class="sub">Your very first one, at ${esc(s.firstRun.event)}. ${plural(s.count, "run", "runs")} since then.</p>` });

    if (s.special.length) {
      const xmas = s.special.some((r) => r.date.endsWith("-12-25"));
      const ny = s.special.some((r) => r.date.endsWith("-01-01"));
      out.push({ html: `
        <p class="eyebrow">Holiday runs ${xmas ? "🎄" : "🥂"}</p>
        <p class="lead xl">${xmas && ny ? "Christmas and New Year's Day" : xmas ? "Christmas Day" : "New Year's Day"}</p>
        <p class="sub">You ran when most people stayed in bed. ${s.special.map((r) => esc(r.event)).filter((e, k, a) => a.indexOf(e) === k).join(", ")}.</p>` });
    }

    const chips = s.traits.length ? `<div class="chips later">${s.traits.map((t) => `<span class="chip">+ ${t.emoji} ${esc(t.name.replace(/^The /, ""))}</span>`).join("")}</div>` : "";
    out.push({ fx: "slot", html: `
      <p class="eyebrow">Your runner type is…</p>
      <p class="emoji" data-slot="emoji">${s.type.emoji}</p>
      <p class="lead xl" data-slot="name">${esc(s.type.name)}</p>
      <p class="sub later">${esc(s.type.line)}</p>
      ${chips}` });

    return out.map((sl, k) => ({ ...sl, pal: PALETTES[k % PALETTES.length] }));
  }

  function summaryRows(s) {
    return [
      ["Runs", String(s.count)],
      ["Kilometres", km(s.km)],
      s.fastest && ["Fastest", time(s.fastest.secs)],
      s.streak >= 2 && ["Longest streak", `${s.streak} weeks`],
      ["Home course", s.home],
      ["Courses", String(s.events)],
    ].filter(Boolean);
  }

  // The other share picture, 1080 x 1920: the year's numbers as a plain list, runner type on top.
  function drawSummary(s, who) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1920;
    const g = c.getContext("2d");
    const fit = (text, weight, size, max) => {
      do { g.font = `${weight} ${size}px ${FONT}`; size -= 4; } while (g.measureText(text).width > max && size > 20);
    };
    g.textBaseline = "alphabetic";
    g.fillStyle = INK; g.fillRect(0, 0, 1080, 1920);
    g.fillStyle = LIME; g.fillRect(0, 0, 1080, 14);
    g.fillStyle = PAPER;
    const whose = who.firstName ? `${who.firstName}'s` : "My";
    fit(whose, 800, 64, 960); g.fillText(whose, 60, 190);
    g.fillStyle = LIME; fit(String(s.year), 900, 340, 960); g.fillText(String(s.year), 50, 490);
    g.fillStyle = PAPER; fit("in Saturday 5Ks", 700, 60, 960); g.fillText("in Saturday 5Ks", 60, 575);
    const type = `${s.type.emoji}  ${s.type.name}`;
    fit(type, 800, 50, 900);
    const tw = g.measureText(type).width;
    g.fillStyle = LIME; g.beginPath(); g.roundRect(60, 625, tw + 64, 84, 42); g.fill();
    g.fillStyle = INK; g.fillText(type, 92, 684);
    let y = 830;
    for (const [label, value] of summaryRows(s)) {
      g.fillStyle = PAPER;
      g.globalAlpha = 0.25; g.fillRect(60, y - 56, 960, 2);
      g.globalAlpha = 0.7; g.font = `600 32px ${FONT}`; g.fillText(label.toUpperCase(), 60, y);
      g.globalAlpha = 1;
      fit(value, 800, 72, 960); g.fillText(value, 60, y + 80);
      y += 165;
    }
    g.fillStyle = LIME; g.font = `800 36px ${FONT}`; g.fillText("5K Wrapped", 60, 1850);
    g.fillStyle = PAPER; g.globalAlpha = 0.7; g.font = `600 30px ${FONT}`;
    g.textAlign = "right"; g.fillText("What's your runner type?", 1020, 1850); g.textAlign = "left"; g.globalAlpha = 1;
    return c;
  }

  // The share picture, 1080 x 1920: a collectible runner card. Drawn here, nothing is uploaded.
  function drawCard(s, who) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1920;
    const g = c.getContext("2d");
    const [bg, fg] = cardColour(s.type.name);
    const fit = (text, weight, size, max) => {
      do { g.font = `${weight} ${size}px ${FONT}`; size -= 3; } while (g.measureText(text).width > max && size > 18);
    };
    const wrap = (text, x, y, max, lh, lines) => {
      const words = text.split(" ");
      let line = "", n = 0;
      for (const w of words) {
        const t = line ? `${line} ${w}` : w;
        if (g.measureText(t).width > max && line) { g.fillText(line, x, y + n * lh); line = w; if (++n === lines) return; }
        else line = t;
      }
      g.fillText(line, x, y + n * lh);
    };
    g.textBaseline = "alphabetic";
    g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
    // Confetti in the background corners.
    let seed = s.count * 97 + s.year;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Only where there's no text: the top strip, the bottom strip and the side margins.
    for (let k = 0; k < 80; k++) {
      const zone = rnd();
      const x = zone < 0.7 ? rnd() * 1080 : zone < 0.85 ? rnd() * 70 : 1010 + rnd() * 70;
      const y = zone < 0.35 ? 20 + rnd() * 70 : zone < 0.7 ? 1790 + rnd() * 120 : rnd() * 1920;
      g.save(); g.translate(x, y); g.rotate(rnd() * 6);
      g.fillStyle = CONFETTI[k % CONFETTI.length] === bg ? INK : CONFETTI[k % CONFETTI.length];
      g.globalAlpha = 0.85; g.fillRect(-9, -4, 18, 8); g.restore();
    }
    g.fillStyle = fg; g.font = `800 30px ${FONT}`;
    g.fillText(`5K WRAPPED · ${s.year}`, 90, 125);

    // The card.
    const X = 90, Y = 170, W = 900, H = 1250;
    g.fillStyle = INK; g.beginPath(); g.roundRect(X, Y, W, H, 48); g.fill();
    const holo = g.createLinearGradient(X, Y, X + W, Y + H);
    [[0, LIME], [0.35, BLUE], [0.6, PINK], [1, SUN]].forEach(([o, col]) => holo.addColorStop(o, col));
    g.save(); g.globalAlpha = 0.14; g.fillStyle = holo; g.beginPath(); g.roundRect(X, Y, W, H, 48); g.fill(); g.restore();
    g.lineWidth = 8; g.strokeStyle = holo; g.beginPath(); g.roundRect(X + 4, Y + 4, W - 8, H - 8, 44); g.stroke();

    g.fillStyle = LIME; g.font = `900 150px ${FONT}`; g.fillText(String(s.attrs.ovr), 140, 335);
    g.fillStyle = PAPER; g.font = `800 34px ${FONT}`; g.fillText("OVERALL", 146, 385);
    g.textAlign = "right"; g.font = `190px ${FONT}`; g.fillText(s.type.emoji, 940, 390); g.textAlign = "left";
    g.globalAlpha = 0.7; g.font = `700 34px ${FONT}`;
    g.fillText(`${(who.firstName || "Runner").toUpperCase()} · ${s.year}`, 140, 470);
    g.globalAlpha = 1;
    fit(s.type.name, 900, 92, 800); g.fillText(s.type.name, 140, 570);
    g.globalAlpha = 0.85; g.font = `500 36px ${FONT}`; wrap(s.type.line, 140, 635, 800, 46, 2); g.globalAlpha = 1;
    g.globalAlpha = 0.25; g.fillRect(140, 735, 800, 2); g.globalAlpha = 1;
    s.attrs.list.forEach(([label, v], k) => {
      const x = 140 + (k % 2) * 410, y = 840 + Math.floor(k / 2) * 110;
      g.fillStyle = v >= 80 ? LIME : PAPER; g.font = `900 80px ${FONT}`; g.fillText(String(v), x, y);
      const w = g.measureText(String(v)).width;
      g.fillStyle = PAPER; g.globalAlpha = 0.75; g.font = `800 34px ${FONT}`; g.fillText(label, x + w + 16, y); g.globalAlpha = 1;
    });
    let cx = 140;
    for (const t of s.traits) {
      const label = `+ ${t.emoji} ${t.name.replace(/^The /, "")}`;
      g.font = `700 30px ${FONT}`;
      const w = g.measureText(label).width + 44;
      if (cx + w > 940) break;
      g.fillStyle = "rgba(243, 239, 230, .14)"; g.beginPath(); g.roundRect(cx, 1105, w, 58, 29); g.fill();
      g.fillStyle = PAPER; g.fillText(label, cx + 22, 1144);
      cx += w + 14;
    }
    // Every week of the year: lit if they ran.
    const cols = 18, cell = 38, gap = 6;
    s.grid.forEach((w, k) => {
      const x = 140 + (k % cols) * (cell + gap), y = 1210 + Math.floor(k / cols) * (cell + gap);
      g.fillStyle = w.ran ? LIME : "rgba(243, 239, 230, .14)";
      if (w.future) { g.strokeStyle = "rgba(243, 239, 230, .25)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, cell - 2, cell - 2); }
      else { g.beginPath(); g.roundRect(x, y, cell, cell, 7); g.fill(); }
    });

    // Under the card: the brag line, then the question that gets people to make their own.
    g.fillStyle = fg;
    const brag = [`${s.count} runs`, `${km(s.km)} km`, s.fastest && `${time(s.fastest.secs)} best`].filter(Boolean).join("  ·  ");
    fit(brag, 800, 46, 900); g.fillText(brag, 90, 1530);
    fit("What's your runner type?", 900, 70, 900); g.fillText("What's your runner type?", 90, 1680);
    g.globalAlpha = 0.8; g.font = `600 36px ${FONT}`;
    g.fillText("Find out with 5K Wrapped, free for Chrome", 90, 1745);
    g.globalAlpha = 1;
    return c;
  }

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; }
    .scrim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(8, 8, 8, .9); display: grid; place-items: center;
      font-family: ${FONT}; -webkit-font-smoothing: antialiased; }
    .card { position: relative; height: min(92vh, 900px); aspect-ratio: 9 / 16; border-radius: 20px; overflow: hidden;
      background: var(--bg); color: var(--fg); transition: background-color .45s ease, color .45s ease; container-type: size;
      user-select: none; -webkit-user-select: none; cursor: pointer; box-shadow: 0 30px 80px rgba(0,0,0,.5); outline: none; }
    @media (max-width: 560px), (max-height: 520px) { .card { height: 100dvh; width: 100vw; aspect-ratio: auto; border-radius: 0; } }
    .bars { position: absolute; top: 14px; left: 14px; right: 14px; display: flex; gap: 4px; z-index: 3; }
    .bar { flex: 1; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--fg) 25%, transparent); overflow: hidden; }
    .bar i { display: block; height: 100%; width: 0; background: var(--fg); }
    .bar.done i { width: 100%; }
    .x { position: absolute; top: 26px; right: 10px; z-index: 4; width: 44px; height: 44px; border: 0; border-radius: 50%;
      background: transparent; color: var(--fg); font: 400 30px/1 ${FONT}; cursor: pointer; }
    .x:hover { background: color-mix(in srgb, var(--fg) 12%, transparent); }
    .x:focus-visible, .btn:focus-visible, .yr:focus-visible, .opt:focus-visible { outline: 3px solid var(--ac); outline-offset: 2px; }
    .confetti { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
    .slide { position: absolute; inset: 0; padding: 15cqh 8cqw 10cqh; display: flex; flex-direction: column; justify-content: center; gap: 2.2cqh; }
    .slide > * { animation: up .6s cubic-bezier(.2, .8, .2, 1) both; animation-delay: calc(var(--i) * 90ms); }
    .slide > .big, .slide > .emoji { animation-name: pop; animation-duration: .7s; transform-origin: left bottom; }
    @keyframes up { from { opacity: 0; transform: translateY(18px); } }
    @keyframes pop { 0% { opacity: 0; transform: scale(.55); } 65% { opacity: 1; transform: scale(1.06); } 100% { transform: scale(1); } }
    .eyebrow { font: 700 clamp(11px, 3.2cqw, 15px)/1.2 ${FONT}; letter-spacing: .14em; text-transform: uppercase; color: var(--ac); }
    .tag { display: inline-block; margin-left: 6px; padding: 3px 8px; border-radius: 999px; background: var(--fg); color: var(--bg); letter-spacing: .06em;
      animation: wiggle 1.2s ease-in-out .9s 2; }
    @keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
    .big { font: 900 clamp(56px, 30cqw, 170px)/.88 ${FONT}; letter-spacing: -.05em; font-variant-numeric: tabular-nums; }
    .emoji { font-size: clamp(56px, 26cqw, 150px); line-height: 1; }
    .lead { font: 800 clamp(20px, 7cqw, 36px)/1.1 ${FONT}; letter-spacing: -.02em; text-wrap: balance; }
    .lead.xl { font-size: clamp(30px, 12cqw, 64px); line-height: .98; letter-spacing: -.035em; overflow-wrap: anywhere; }
    .sub { font: 500 clamp(14px, 4.2cqw, 19px)/1.4 ${FONT}; opacity: .85; text-wrap: pretty; }
    .hint { margin-top: 3cqh; opacity: .6; animation: up .6s both .4s, breathe 2s ease-in-out 1.2s infinite; }
    @keyframes breathe { 50% { opacity: .25; } }
    .opts { display: grid; gap: 1.4cqh; margin-top: 2cqh; }
    .opt { min-height: 52px; padding: 12px 18px; border: 0; border-radius: 14px; text-align: left; cursor: pointer;
      background: color-mix(in srgb, var(--fg) 12%, transparent); color: var(--fg);
      font: 800 clamp(17px, 6cqw, 26px)/1.15 ${FONT}; letter-spacing: -.01em; transition: transform .15s ease, background-color .15s ease; }
    .opt:hover { background: color-mix(in srgb, var(--fg) 20%, transparent); transform: translateX(4px); }
    .opt:active { transform: scale(.98); }
    .weeks { display: grid; grid-template-columns: repeat(18, 1fr); gap: 1.1cqw; margin-top: 1cqh; }
    .weeks i { aspect-ratio: 1; border-radius: 3px; background: color-mix(in srgb, var(--fg) 14%, transparent);
      animation: cell .35s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(.5s + var(--k) * 22ms); }
    .weeks i.on { background: var(--ac); }
    .weeks i.dim { background: color-mix(in srgb, var(--fg) 38%, transparent); }
    .weeks i.future { background: transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fg) 22%, transparent); }
    @keyframes cell { from { transform: scale(0); } }
    .chart { display: flex; align-items: flex-end; gap: 1.6cqw; height: 28cqh; margin-top: 3cqh; }
    .col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; }
    .col i { width: 100%; height: calc(var(--h) * (100% - 40px)); min-height: 3px; border-radius: 4px 4px 1px 1px;
      background: color-mix(in srgb, var(--fg) 30%, transparent); transform-origin: bottom;
      animation: grow .7s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(.25s + var(--k) * 45ms); }
    .col em { font: 800 11px/1 ${FONT}; font-style: normal; opacity: 0; animation: up .4s both; animation-delay: calc(.8s + var(--k) * 45ms); }
    .col.top em { opacity: 1; }
    .col.top i { background: var(--ac); }
    .col b { font: 700 11px/1 ${FONT}; opacity: .7; }
    @keyframes grow { from { transform: scaleY(0); } }
    .rows { display: grid; gap: 0; margin-top: 1cqh; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 1.5cqh 0; border-top: 1px solid color-mix(in srgb, var(--fg) 22%, transparent); }
    .row span { font: 600 clamp(11px, 3cqw, 14px)/1.2 ${FONT}; letter-spacing: .1em; text-transform: uppercase; opacity: .7; white-space: nowrap; }
    .row strong { font: 800 clamp(16px, 5.4cqw, 26px)/1.15 ${FONT}; text-align: right; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 2cqh; }
    .btn { border: 0; border-radius: 999px; padding: 12px 20px; min-height: 44px; font: 700 15px/1 ${FONT}; cursor: pointer;
      background: var(--ac); color: var(--bg); transition: transform .15s ease, filter .15s ease; }
    .btn.ghost { background: transparent; color: var(--fg); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--fg) 35%, transparent); }
    .btn:hover { transform: translateY(-1px); filter: brightness(1.06); }
    .btn:active { transform: translateY(1px) scale(.98); }
    .years { display: flex; gap: 6px; flex-wrap: wrap; }
    .yr { border: 0; background: transparent; color: var(--fg); opacity: .6; font: 700 14px/1 ${FONT}; padding: 8px 10px; border-radius: 8px; cursor: pointer; }
    .yr[aria-current="true"] { opacity: 1; box-shadow: inset 0 -2px 0 var(--ac); }
    .yr:hover { opacity: 1; }
    .kinds { display: inline-flex; align-self: flex-start; padding: 4px; gap: 4px; border-radius: 999px; background: color-mix(in srgb, var(--fg) 12%, transparent); }
    .kind { border: 0; border-radius: 999px; padding: 9px 16px; min-height: 36px; background: transparent; color: var(--fg); cursor: pointer;
      font: 700 14px/1 ${FONT}; opacity: .75; transition: background-color .15s ease, color .15s ease; }
    .kind:hover { opacity: 1; }
    .kind[aria-pressed="true"] { background: var(--ac); color: var(--bg); opacity: 1; }
    .kind:focus-visible { outline: 3px solid var(--ac); outline-offset: 2px; }
    .xx { opacity: .35; }
    .big.mid { font-size: clamp(44px, 21cqw, 120px); white-space: nowrap; }
    .race { display: grid; gap: 2.4cqh; margin: 2cqh 0 1cqh; }
    .lane { position: relative; height: 13cqw; border-bottom: 2px dashed color-mix(in srgb, var(--fg) 35%, transparent);
      box-shadow: inset -4px 0 0 var(--ac); }
    .lane .who { position: absolute; left: 0; top: -2px; font: 700 clamp(11px, 3.2cqw, 14px)/1 ${FONT}; opacity: .8; }
    .lane i { position: absolute; bottom: 2px; left: 0; font-size: 9cqw; line-height: 1; font-style: normal; transform: scaleX(-1);
      animation: dash var(--d) cubic-bezier(.35,.05,.6,1) .9s both; }
    @keyframes dash { from { left: 0; } to { left: calc(100% - 10cqw); } }
    .slide > .result { animation-name: up; animation-duration: .5s; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip { padding: 8px 12px; border-radius: 999px; background: color-mix(in srgb, var(--fg) 14%, transparent); font: 700 clamp(12px, 3.6cqw, 15px)/1 ${FONT}; }
    .later { visibility: hidden; }
    .later.shown { visibility: visible; animation: up .5s cubic-bezier(.2,.8,.2,1) both; }
    .spin { animation: none !important; }
    .cardwrap { perspective: 900px; display: flex; justify-content: center; }
    .cardimg { position: relative; height: 62cqh; aspect-ratio: 9 / 16; border-radius: 12px; overflow: hidden; transform-style: preserve-3d;
      transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform .12s ease-out; box-shadow: 0 18px 40px rgba(0,0,0,.45); }
    .cardimg img { display: block; width: 100%; height: 100%; }
    .cardimg::after { content: ""; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: overlay;
      background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.55) 45%, rgba(198,244,50,.35) 50%, rgba(255,156,207,.35) 55%, transparent 70%);
      background-size: 250% 250%; background-position: var(--sx, 100%) 0; animation: sheen 3.2s ease-in-out infinite; }
    @keyframes sheen { 0% { background-position: 120% 0; } 60%, 100% { background-position: -20% 0; } }
    .slide.summary { justify-content: flex-start; padding-top: 9cqh; gap: 1.6cqh; }
    .live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    @media (prefers-reduced-motion: reduce) {
      .slide > *, .col i, .col em, .weeks i, .tag, .hint { animation: none; }
      .lane i { animation: none; left: calc(100% - 10cqw); }
      .col em { opacity: 0; } .col.top em { opacity: 1; }
      .card, .opt, .cardimg { transition: none; } .cardimg::after { animation: none; }
    }
  `;

  FKW.openStory = function openStory(page, year) {
    if (FKW.storyOpen) return;
    FKW.storyOpen = true;
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "closed" });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lastFocus = document.activeElement;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    root.innerHTML = `<style>${CSS}</style>
      <div class="scrim">
        <div class="card" role="dialog" aria-modal="true" aria-label="5K Wrapped" tabindex="-1">
          <div class="bars"></div>
          <button class="x" type="button" aria-label="Close">×</button>
          <div class="stage"></div>
          <p class="live" aria-live="polite"></p>
        </div>
      </div>`;
    document.body.appendChild(host);
    const card = root.querySelector(".card"), stage = root.querySelector(".stage"), barsEl = root.querySelector(".bars"), live = root.querySelector(".live");

    let s, slides, i = 0, t0 = 0, held = 0, paused = false, raf = 0, holdTimer = 0;

    function load(y) {
      year = y;
      s = FKW.stats(page.runs, y);
      slides = buildSlides(s, page);
      slides.push({ summary: true, pal: PALETTES[0] });
      barsEl.innerHTML = slides.map(() => `<span class="bar"><i></i></span>`).join("");
      show(0);
    }

    let cardUrl = null, cardBlob = null, cardKind = "runner";
    const drawKind = () => (cardKind === "runner" ? drawCard : drawSummary)(s, page);
    function summaryHtml() {
      const years = FKW.yearsIn(page.runs);
      cardBlob = null;
      const canvas = drawKind();
      cardUrl = canvas.toDataURL("image/png");
      canvas.toBlob((b) => { cardBlob = b; }, "image/png");
      const canShare = !!(navigator.canShare && navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] }));
      const switcher = years.length > 1 ? `<div class="years" role="group" aria-label="Year">${years.slice(0, 6).map((y) => `<button class="yr" type="button" data-year="${y}" aria-current="${y === year}">${y}</button>`).join("")}</div>` : "";
      return `
        <div class="kinds" role="group" aria-label="Card to share">
          <button class="kind" type="button" data-kind="runner" aria-pressed="${cardKind === "runner"}">Runner card</button>
          <button class="kind" type="button" data-kind="summary" aria-pressed="${cardKind === "summary"}">Summary</button>
        </div>
        <div class="cardwrap"><div class="cardimg"><img src="${cardUrl}" alt="${cardKind === "runner" ? "Runner card" : "Summary"}: ${esc(s.type.name)}, ${s.count} runs, ${km(s.km)} km"></div></div>
        <div class="acts">
          ${canShare ? `<button class="btn" type="button" data-act="share">Share</button>` : ""}
          <button class="btn${canShare ? " ghost" : ""}" type="button" data-act="save">Save image</button>
          <button class="btn ghost" type="button" data-act="copy">Copy</button>
        </div>
        ${switcher}`;
    }

    function quizHtml(q) {
      return `
        <p class="eyebrow">${q.eyebrow}</p>
        <p class="lead xl">${esc(q.question)}</p>
        <div class="opts" role="group" aria-label="${esc(q.question)}">${q.options.map((o, k) => `<button class="opt" type="button" data-guess="${k}">${esc(o)}</button>`).join("")}</div>`;
    }

    function countUp(el) {
      const to = Number(el.dataset.count);
      if (reduce || !Number.isFinite(to)) return;
      const isTime = "time" in el.dataset, plain = "plain" in el.dataset;
      const from = plain ? to - 30 : 0, dur = 1100, start = performance.now();
      const step = (now) => {
        if (!el.isConnected) return;
        const k = Math.min(1, (now - start) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        el.textContent = isTime ? time(v) : String(v);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    function confetti() {
      if (reduce) return;
      const r = card.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      const c = document.createElement("canvas");
      c.className = "confetti";
      c.width = r.width * dpr; c.height = r.height * dpr;
      card.appendChild(c);
      const g = c.getContext("2d");
      g.scale(dpr, dpr);
      const bits = Array.from({ length: 150 }, (_, k) => ({
        x: r.width * (0.2 + Math.random() * 0.6), y: r.height * 0.55,
        vx: (Math.random() - 0.5) * 10, vy: -6 - Math.random() * 12,
        w: 6 + Math.random() * 7, h: 3 + Math.random() * 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35,
        col: CONFETTI[k % CONFETTI.length],
      }));
      const start = performance.now();
      const step = (now) => {
        const t = now - start;
        g.clearRect(0, 0, r.width, r.height);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1600) / 1000);
        for (const b of bits) {
          b.vy += 0.33; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.a += b.va;
          g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.col; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
        }
        if (t < 2600 && c.isConnected) requestAnimationFrame(step);
        else c.remove();
      };
      requestAnimationFrame(step);
    }

    function render() {
      const sl = slides[i];
      let html;
      if (sl.summary) html = summaryHtml();
      else if (sl.quiz) html = sl.answered ? sl.reveal(sl.reaction) : quizHtml(sl.quiz);
      else html = sl.html;
      stage.innerHTML = `<section class="slide${sl.summary ? " summary" : ""}">${html}</section>`;
      [...stage.querySelector(".slide").children].forEach((el, k) => el.style.setProperty("--i", k));
      stage.querySelectorAll("[data-count]").forEach(countUp);
      live.textContent = stage.textContent.replace(/\s+/g, " ").trim();
      t0 = performance.now(); held = 0;
    }

    function show(n) {
      i = Math.max(0, Math.min(slides.length - 1, n));
      const sl = slides[i];
      card.querySelectorAll(".confetti").forEach((c) => c.remove());
      card.style.setProperty("--bg", sl.pal.bg);
      card.style.setProperty("--fg", sl.pal.fg);
      card.style.setProperty("--ac", sl.pal.ac);
      [...barsEl.children].forEach((b, k) => { b.classList.toggle("done", k < i); b.firstChild.style.width = k < i ? "100%" : "0"; });
      render();
      const at = i;
      if (sl.fx === "confetti") setTimeout(() => { if (i === at) confetti(); }, 350);
      if (sl.fx === "slot") spin();
      if (sl.quiz && !sl.answered) stage.querySelector(".opt")?.focus({ preventScroll: true });
    }

    // The runner type lands like a slot machine: fast flicks, slowing down, then the real one.
    function spin() {
      const emoji = stage.querySelector('[data-slot="emoji"]'), name = stage.querySelector('[data-slot="name"]');
      const done = () => {
        stage.querySelectorAll(".later").forEach((el) => el.classList.add("shown"));
        if (!reduce) confetti();
      };
      if (reduce || !emoji) { done(); return; }
      const finalEmoji = emoji.textContent, finalName = name.textContent;
      const pool = shuffle(DECOYS.filter((d) => !d.endsWith(finalName)));
      emoji.classList.add("spin"); name.classList.add("spin");
      let k = 0, delay = 45;
      const flick = () => {
        if (!emoji.isConnected) return;
        if (k >= 14) {
          emoji.textContent = finalEmoji; name.textContent = finalName;
          emoji.classList.remove("spin"); name.classList.remove("spin");
          emoji.style.animation = "pop .6s cubic-bezier(.2,.8,.2,1) both";
          done();
          return;
        }
        const [e, ...rest] = pool[k % pool.length].split(" ");
        emoji.textContent = e; name.textContent = rest.join(" ");
        k++; delay *= 1.15;
        setTimeout(flick, delay);
      };
      flick();
    }

    // A guess (k), or a tap past the question without one (null): show the answer.
    function answer(k) {
      const sl = slides[i];
      sl.answered = true;
      sl.reaction = k === null ? null : sl.quiz.react(k);
      render();
      card.focus({ preventScroll: true });
      const at = i;
      if (k === sl.quiz.answer) setTimeout(() => { if (i === at) confetti(); }, 300);
    }

    function tick(now) {
      raf = requestAnimationFrame(tick);
      const sl = slides[i];
      const waiting = sl.summary || (sl.quiz && !sl.answered);
      if (paused || waiting || document.hidden) { t0 = now - held; return; }
      held = now - t0;
      const k = Math.min(1, held / (sl.fx === "slot" || sl.fx === "race" ? SLIDE_MS + 3000 : SLIDE_MS));
      barsEl.children[i].firstChild.style.width = `${k * 100}%`;
      if (k >= 1) show(i + 1);
    }

    function next() {
      const sl = slides[i];
      if (sl.quiz && !sl.answered) answer(null);
      else show(i + 1);
    }

    function close() {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey, true);
      host.remove();
      FKW.storyOpen = false;
      document.documentElement.style.overflow = oldOverflow;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    async function act(kind, btn) {
      const blob = cardBlob || await new Promise((ok) => drawKind().toBlob(ok, "image/png"));
      const name = `5k-wrapped-${s.year}.png`;
      if (kind === "share") {
        try {
          await navigator.share({ files: [new File([blob], name, { type: "image/png" })], text: "My year in Saturday 5Ks. What's your runner type? #5KWrapped" });
        } catch { /* closed the share sheet */ }
      } else if (kind === "save") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        btn.textContent = "Saved ✓";
      } else {
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          btn.textContent = "Copied ✓";
        } catch {
          btn.textContent = "Couldn't copy";
        }
      }
    }

    card.addEventListener("pointerleave", () => {
      const img = stage.querySelector(".cardimg");
      if (img) { img.style.removeProperty("--rx"); img.style.removeProperty("--ry"); }
    });

    // The card tilts toward the pointer and its shine follows.
    card.addEventListener("pointermove", (e) => {
      const img = stage.querySelector(".cardimg");
      if (!img || reduce) return;
      const r = img.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      if (Math.abs(x) > 0.8 || Math.abs(y) > 0.8) { img.style.removeProperty("--rx"); img.style.removeProperty("--ry"); return; }
      img.style.setProperty("--ry", `${x * 16}deg`);
      img.style.setProperty("--rx", `${-y * 16}deg`);
    });

    function onKey(e) {
      const focused = root.activeElement;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowRight" || (e.key === " " && (!focused || focused === card))) { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1); }
      else if (/^[1-3]$/.test(e.key) && slides[i].quiz && !slides[i].answered && Number(e.key) <= slides[i].quiz.options.length) { e.preventDefault(); answer(Number(e.key) - 1); }
      else return;
      e.stopPropagation();
    }

    root.querySelector(".x").addEventListener("click", (e) => { e.stopPropagation(); close(); });
    root.querySelector(".scrim").addEventListener("click", (e) => { if (e.target === e.currentTarget) close(); });
    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      holdTimer = setTimeout(() => { paused = true; }, 220);
    });
    card.addEventListener("pointerup", () => { clearTimeout(holdTimer); });
    card.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn) {
        e.stopPropagation();
        if (btn.dataset.guess !== undefined) answer(Number(btn.dataset.guess));
        else if (btn.dataset.act) act(btn.dataset.act, btn);
        else if (btn.dataset.year) load(Number(btn.dataset.year));
        else if (btn.dataset.kind && btn.dataset.kind !== cardKind) { cardKind = btn.dataset.kind; render(); root.querySelector(`[data-kind="${cardKind}"]`)?.focus(); }
        return;
      }
      if (paused) { paused = false; return; } // end of a press-and-hold, not a tap
      const r = card.getBoundingClientRect();
      // The left quarter goes back, except on the cover, where any tap starts the story.
      if (i > 0 && e.clientX - r.left < r.width * 0.25) show(i - 1);
      else next();
    });
    document.addEventListener("keydown", onKey, true);

    load(year);
    card.focus();
    raf = requestAnimationFrame(tick);
  };

  FKW._drawCard = drawCard;
  FKW._drawSummary = drawSummary;
})();
