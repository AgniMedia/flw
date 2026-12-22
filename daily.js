/* Dates, puzzle numbers and answer matching. No DOM in here. */
(function () {
  const C = window.BY_CONFIG;

  // Test-only overrides, honoured on localhost or a local file and nowhere else:
  //   ?now=2026-12-22T23:59:45   pretend the clock reads this (local time) at load, then runs on
  //   ?step=5                    a 5-second clock instead of 30
  //   ?fresh                     ignore and clear saved progress
  const local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname) || location.protocol === "file:";
  const qs = local ? new URLSearchParams(location.search) : new URLSearchParams();
  let offset = 0;
  if (qs.get("now")) {
    const t = new Date(qs.get("now")).getTime();
    if (!isNaN(t)) offset = t - Date.now();
  }
  const now = () => Date.now() + offset;
  const stepMs = (local && +qs.get("step") > 0 ? +qs.get("step") : C.STEP_SECONDS) * 1000;

  // Whole days between two local calendar dates, immune to daylight-saving shifts.
  function dayIndex(ts) {
    const d = new Date(ts);
    const [y, m, dd] = C.LAUNCH_DATE.split("-").map(Number);
    return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(y, m - 1, dd)) / 864e5);
  }

  // Puzzle number = days since launch + 1, never below 1.
  const todayNumber = () => Math.max(1, dayIndex(now()) + 1);
  const prelaunch = () => dayIndex(now()) < 0;
  // Launch-week winter look, by the player's own calendar date (inclusive range).
  function winter(ts = now()) {
    if (!C.WINTER_FROM || !C.WINTER_TO) return false;
    const d = new Date(ts), p = x => String(x).padStart(2, "0");
    const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    return day >= C.WINTER_FROM && day <= C.WINTER_TO;
  }
  function msToLaunch() {
    const [y, m, d] = C.LAUNCH_DATE.split("-").map(Number);
    return new Date(y, m - 1, d).getTime() - now();
  }

  // Puzzle #n comes from the server one day at a time (api/puzzle.js), so future answers never reach the browser.
  const cache = {};
  const dateFor = n => {   // the calendar date of puzzle #n
    const [y, m, d] = C.LAUNCH_DATE.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n - 1)).toISOString().slice(0, 10);
  };
  async function loadPuzzle(n) {
    if (cache[n]) return cache[n];
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch("/api/puzzle?date=" + dateFor(n));
        if (r.ok) { const j = await r.json(); if (j.puzzle) return (cache[n] = j.puzzle); }
        if (r.status === 403 || r.status === 400) break;   // asked too early: no point retrying
      } catch (e) { /* offline or blocked: retry */ }
      await new Promise(ok => setTimeout(ok, 800 * (attempt + 1)));
    }
    throw new Error("puzzle " + n + " unavailable");
  }
  const puzzle = n => cache[n];

  function msToMidnight() {
    const t = now(), d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - t;
  }

  // Uppercase, trim, letters only.
  const clean = s => String(s || "").toUpperCase().replace(/[^A-Z]/g, "");

  // A guess matches a listed word exactly, or as its simple plural/singular,
  // with plural matching only for words longer than 3 letters.
  function forms(w) {
    const out = [w];
    if (w.length > 3) {
      out.push(w + "S", w + "ES");
      if (/[^AEIOU]Y$/.test(w)) out.push(w.slice(0, -1) + "IES");
      if (/S$/.test(w) && w.length > 4) out.push(w.slice(0, -1));
      if (/IES$/.test(w) && w.length > 4) out.push(w.slice(0, -3) + "Y");
    }
    return out;
  }
  const matches = (guess, list) => list.some(w => forms(w).includes(guess));

  // Typing the whole phrase (DOORBELL for BELL, TUNING FORK for FORK) means the player has solved it.
  // True when the guess is a clue joined to the answer, either way round, or the phrase from the end screen.
  function solvesAsPhrase(guess, p) {
    const withAnswer = (g, base) => p.answers.some(a => forms(clean(a)).some(f => g === base + f || g === f + base));
    return p.clues.some((c, i) => {
      if (withAnswer(guess, clean(c))) return true;
      const phrase = String((p.why || [])[i] || "").replace(/^(a|an|the)\s+/i, "");
      return clean(phrase) === guess && p.answers.some(a => guess.includes(clean(a)));
    });
  }

  const fmtTime = ms => {
    const s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const fmtClock = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, "0")).join(":");
  };

  window.BY = Object.assign(window.BY || {}, {
    local, qs, now, stepMs, dayIndex, todayNumber, prelaunch, winter, msToLaunch, puzzle, loadPuzzle, msToMidnight, clean, matches, solvesAsPhrase, fmtTime, fmtClock
  });
})();
