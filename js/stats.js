// Everything the story says, worked out from the runner's full history for one calendar year.
(() => {
  const FKW = (globalThis.FKW ||= {});
  // parkrun's own milestones: 5k runs, and junior (2k) runs.
  const MILESTONES = [25, 50, 100, 250, 500, 1000];
  const JUNIOR_MILESTONES = [11, 21, 50, 100, 250];
  const DAY = 86400000;

  const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  // Weeks counted from a Monday, so a Saturday and that week's Christmas Day share a week.
  const week = (iso) => Math.floor((utc(iso) - utc("1990-01-01")) / (7 * DAY));
  const isJunior = (event) => /junior/i.test(event);

  FKW.yearsIn = (runs) => [...new Set(runs.map((r) => +r.date.slice(0, 4)))].sort((a, b) => b - a);

  FKW.defaultYear = (runs, today = new Date()) => {
    const years = FKW.yearsIn(runs);
    if (!years.length) return null;
    let y = today.getFullYear();
    // Early January still belongs to last year's story.
    if (today.getMonth() === 0 && today.getDate() < 15) y -= 1;
    return years.includes(y) ? y : years[0];
  };

  FKW.stats = function stats(all, year, today = new Date()) {
    const runs = all.filter((r) => +r.date.slice(0, 4) === year);
    const before = all.filter((r) => +r.date.slice(0, 4) < year);
    if (!runs.length) return null;

    const km = runs.reduce((s, r) => s + (isJunior(r.event) ? 2 : 5), 0);

    // Times only compare on one distance: the one this runner runs most.
    const juniorShare = runs.filter((r) => isJunior(r.event)).length / runs.length;
    const sameDistance = (r) => isJunior(r.event) === juniorShare > 0.5;
    const timed = runs.filter(sameDistance);

    const fastest = timed.reduce((a, r) => (!a || r.secs < a.secs ? r : a), null);
    const earlierBest = before.filter(sameDistance).reduce((m, r) => Math.min(m, r.secs), Infinity);

    // A PB is a run faster than every earlier run; the very first run doesn't count.
    let best = Infinity, pbs = 0, n = 0;
    for (const r of all.filter(sameDistance)) {
      const inYear = +r.date.slice(0, 4) === year;
      if (n > 0 && r.secs < best && inYear) pbs++;
      best = Math.min(best, r.secs);
      n++;
    }
    const allTimeBest = all.filter(sameDistance).reduce((a, r) => (!a || r.secs < a.secs ? r : a), null);

    // Longest run of consecutive weeks with a run.
    const weeks = [...new Set(runs.map((r) => week(r.date)))].sort((a, b) => a - b);
    let streak = 0, cur = 0, curStart = 0, streakFrom = null, streakTo = null;
    weeks.forEach((w, i) => {
      if (i && w === weeks[i - 1] + 1) cur++;
      else { cur = 1; curStart = w; }
      if (cur > streak) { streak = cur; streakFrom = curStart; streakTo = w; }
    });
    const inWeek = (w) => runs.filter((r) => week(r.date) === w).map((r) => r.date);

    // Saturdays so far this year (or all of a past year).
    const end = year === today.getFullYear() ? Math.min(utc(`${year}-12-31`), Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) : utc(`${year}-12-31`);
    let saturdays = 0;
    for (let t = utc(`${year}-01-01`); t <= end; t += DAY) if (new Date(t).getUTCDay() === 6) saturdays++;

    const months = Array(12).fill(0);
    runs.forEach((r) => months[+r.date.slice(5, 7) - 1]++);
    const busiest = months.indexOf(Math.max(...months));

    // One cell per week of the year: ran, missed, or still to come; the streak's weeks marked.
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const ran = new Set(weeks);
    const grid = [];
    for (let w = week(`${year}-01-01`); w <= week(`${year}-12-31`); w++) {
      grid.push({ ran: ran.has(w), future: w > week(todayIso), streak: streakFrom !== null && w >= streakFrom && w <= streakTo });
    }

    const counts = new Map();
    runs.forEach((r) => counts.set(r.event, (counts.get(r.event) || 0) + 1));
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const [home, homeCount] = ranked[0];
    const known = new Set(before.map((r) => r.event));
    const newEvents = [...counts.keys()].filter((e) => !known.has(e));

    const placed = runs.filter((r) => r.pos);
    const bestPlace = placed.reduce((a, r) => (!a || r.pos < a.pos ? r : a), null);
    const graded = runs.filter((r) => r.ageGrade);
    const avgGrade = graded.length ? graded.reduce((s, r) => s + r.ageGrade, 0) / graded.length : null;
    const bestGrade = graded.reduce((a, r) => (!a || r.ageGrade > a.ageGrade ? r : a), null);

    // Faster or slower from the year's first three runs to its last three.
    let change = null, earlyAvg = null, lateAvg = null;
    if (timed.length >= 6) {
      const avg = (rs) => Math.round(rs.reduce((s, r) => s + r.secs, 0) / rs.length);
      earlyAvg = avg(timed.slice(0, 3));
      lateAvg = avg(timed.slice(-3));
      change = earlyAvg - lateAvg;
    }

    // Milestones count each distance on its own, as parkrun does.
    const milestones = [];
    const priorSame = before.filter(sameDistance).length;
    (juniorShare > 0.5 ? JUNIOR_MILESTONES : MILESTONES).forEach((m) => {
      if (priorSame < m && priorSame + timed.length >= m) milestones.push({ count: m, run: timed[m - priorSame - 1] });
    });

    // Saturdays actually run (a Christmas Day run isn't a Saturday).
    const satRun = new Set(runs.filter((r) => new Date(utc(r.date)).getUTCDay() === 6).map((r) => r.date)).size;

    // Total time on the course, the time they ran most often, their slowest morning, longest break.
    const totalSecs = runs.reduce((t, r) => t + r.secs, 0);
    const byMinute = new Map();
    timed.forEach((r) => byMinute.set(Math.floor(r.secs / 60), (byMinute.get(Math.floor(r.secs / 60)) || 0) + 1));
    const [sigMinute, sigCount] = [...byMinute].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [null, 0];
    const slowest = timed.reduce((a, r) => (!a || r.secs > a.secs ? r : a), null);
    let gap = null;
    for (let k = 1; k < runs.length; k++) {
      const weeksOff = Math.round((utc(runs[k].date) - utc(runs[k - 1].date)) / (7 * DAY)) - 1;
      if (!gap || weeksOff > gap.weeks) gap = { weeks: weeksOff, from: runs[k - 1].date, to: runs[k].date };
    }

    const special = runs.filter((r) => r.date.endsWith("-12-25") || r.date.endsWith("-01-01"));

    const out = {
      year, count: runs.length, km, saturdays, weeksRun: satRun, totalSecs, sigMinute, sigCount, slowest, gap, earlyAvg, lateAvg, lifetime: all.length, firstYear: before.length === 0,
      firstRun: runs[0], lastRun: runs.at(-1),
      fastest, newPB: fastest && fastest.secs < earlierBest && before.length > 0, earlierBest: isFinite(earlierBest) ? earlierBest : null,
      allTimeBest, pbs, change,
      streak, streakFrom: streakFrom !== null ? inWeek(streakFrom)[0] : null, streakTo: streakTo !== null ? inWeek(streakTo).at(-1) : null,
      months, busiest,
      home, homeCount, events: counts.size, newEvents, topCourses: ranked.slice(0, 3).map(([e]) => e), grid,
      bestPlace, avgPlace: placed.length ? Math.round(placed.reduce((s, r) => s + r.pos, 0) / placed.length) : null,
      avgGrade, bestGrade, milestones, special,
    };
    // Spread and steadiness of the year's times, for the fun types.
    const secsList = timed.map((r) => r.secs);
    const mean = secsList.reduce((a, b) => a + b, 0) / (secsList.length || 1);
    out.timeSd = secsList.length >= 2 ? Math.sqrt(secsList.reduce((a, b) => a + (b - mean) ** 2, 0) / secsList.length) : null;
    out.timeSpread = secsList.length >= 2 ? Math.max(...secsList) - Math.min(...secsList) : 0;
    const monthsSoFar = year === today.getFullYear() ? today.getMonth() + 1 : 12;
    out.everyMonth = months.slice(0, monthsSoFar).every((n) => n > 0);
    out.summerShare = (months[5] + months[6] + months[7]) / runs.length;
    out.winterShare = (months[0] + months[1] + months[11]) / runs.length;
    out.attrs = attributes(out);
    const types = runnerTypes(out);
    out.type = types[0];
    out.traits = types.slice(1, 3).filter((t) => t.score >= 0.6);
    return out;
  };

  const clamp = (v) => Math.max(1, Math.min(99, Math.round(v)));
  const fmt = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const nth = (n) => { const t = n % 100, o = n % 10; return `${n}${t >= 11 && t <= 13 ? "th" : o === 1 ? "st" : o === 2 ? "nd" : o === 3 ? "rd" : "th"}`; };

  // Game-card ratings, 1 to 99. Playful, but each one comes from one plain number.
  function attributes(s) {
    const spd = s.bestGrade ? s.bestGrade.ageGrade + 15 : s.fastest ? 99 - (s.fastest.secs - 900) / 22 : 50;
    const a = [
      ["SPD", clamp(spd)],
      ["ATT", clamp((s.weeksRun / Math.max(1, s.saturdays)) * 99)],
      ["STR", clamp((s.streak / 20) * 99)],
      ["EXP", clamp((s.events / 8) * 99)],
      ["LOY", clamp((s.homeCount / s.count) * 99)],
      ["FRM", clamp(50 + s.pbs * 12 + (s.change || 0) / 3)],
    ];
    return { list: a, ovr: clamp(a.reduce((t, [, v]) => t + v, 0) / a.length) };
  }

  // Every type scores how strongly the year fits it; the best one wins, the next two become traits.
  function runnerTypes(s) {
    const share = s.homeCount / s.count;
    const m = s.milestones.at(-1);
    const all = [
      { emoji: "🔥", name: "The Unstoppable", score: s.streak >= 8 ? s.streak / 12 : 0, line: `${s.streak} weeks in a row. Weather? Never heard of it.` },
      { emoji: "⚡", name: "The PB Machine", score: s.pbs >= 2 ? s.pbs / 3 : 0, line: `${s.pbs} PBs this year. The clock has filed a complaint.` },
      { emoji: "🧭", name: "The Course Collector", score: s.events >= 4 ? Math.max(s.events / 7, s.firstYear ? 0 : s.newEvents.length / 5) : 0, line: `${s.events} different courses. Collecting them like stamps.` },
      { emoji: "🏡", name: "The Local Legend", score: s.count >= 8 && share >= 0.75 ? share * 1.1 : 0, line: `${s.home}, week after week. They should name a bench after you.` },
      { emoji: "🎄", name: "The Festive Fanatic", score: s.special.length ? 0.9 + 0.2 * s.special.length : 0, line: "Christmas Day? New Year's Day? You ran." },
      { emoji: "🌱", name: "The Fresh Legs", score: s.firstYear ? 0.85 : 0, line: "First year done. A dangerous amount of potential." },
      { emoji: "🚀", name: "The Glow-Up", score: (s.change || 0) >= 45 ? s.change / 60 : 0, line: `${fmt(s.change || 0)} faster from your first runs of the year to your last.` },
      { emoji: "⏱️", name: "The Metronome", score: s.timeSd !== null && s.count >= 8 && s.timeSd <= 25 ? 1.2 - s.timeSd / 50 : 0, line: "Your times barely move. Are you a robot? (Respect.)" },
      { emoji: "🏆", name: "The Podium Hunter", score: s.bestPlace && s.bestPlace.pos <= 3 ? 1.3 - s.bestPlace.pos * 0.1 : 0, line: `A ${s.bestPlace ? nth(s.bestPlace.pos) : ""} place finish. Barcode legend.` },
      { emoji: "🍷", name: "The Fine Wine", score: s.avgGrade && s.avgGrade >= 65 ? (s.avgGrade - 55) / 15 : 0, line: `Average age grade ${s.avgGrade ? s.avgGrade.toFixed(1) : ""}%. Better with age.` },
      { emoji: "🌦️", name: "The All-Weather Warrior", score: s.everyMonth && s.count >= 12 ? 0.9 : 0, line: "Every single month. Sun, rain, sideways rain." },
      { emoji: "🎢", name: "The Rollercoaster", score: s.timeSpread >= 360 ? s.timeSpread / 480 : 0, line: "Fast one week, scenic the next. Keeps everyone guessing." },
      { emoji: "☀️", name: "The Summer Fling", score: s.count >= 6 && s.summerShare >= 0.5 ? s.summerShare * 1.4 : 0, line: "Mostly a summer thing. The sun brings you out." },
      { emoji: "❄️", name: "The Winter Warrior", score: s.count >= 6 && s.winterShare >= 0.4 ? s.winterShare * 1.8 : 0, line: "Cold, dark, wet mornings are your favourite. Interesting." },
      { emoji: "🎬", name: "The Cameo", score: s.count <= 5 ? 0.75 : 0, line: "Rare appearances, maximum impact." },
      { emoji: "💯", name: "The Centurion", score: m && m.count >= 100 ? 1.4 : 0, line: m ? `Run number ${m.count} this year. Milestone shirt territory.` : "" },
      { emoji: "☕", name: "The Saturday Regular", score: 0.4, line: "Saturday 9am is sacred. So is the coffee after." },
    ];
    return all.filter((t) => t.score > 0).sort((a, b) => b.score - a.score);
  }
})();
