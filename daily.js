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

  // Puzzle #n. When the list runs out it starts again from #1 (see README: add more before then).
  function puzzle(n) {
    const list = window.PUZZLES;
    const i = (n - 1) % list.length;
    if (n > list.length && !puzzle.warned) {
      puzzle.warned = true;
      console.warn("Famous Last Words: puzzle list exhausted, repeating from #1. Add more to puzzles.json.");
    }
    return list[i];
  }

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

  const fmtTime = ms => {
    const s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const fmtClock = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, "0")).join(":");
  };

  window.BY = Object.assign(window.BY || {}, {
    local, qs, now, stepMs, dayIndex, todayNumber, prelaunch, winter, msToLaunch, puzzle, msToMidnight, clean, matches, fmtTime, fmtClock
  });
})();
