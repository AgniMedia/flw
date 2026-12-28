/* Progress saved on this device only. One record per puzzle number, so an archive can reuse it. */
(function () {
  const C = window.BY_CONFIG, BY = window.BY;
  const KEY = C.STORAGE_KEY;
  let mem = { v: 1, games: {}, prefs: {} };

  let first = true;
  function load() {
    try {
      if (first && BY.qs.has("fresh")) localStorage.removeItem(KEY);
      first = false;
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1 && s.games) mem = { v: 1, games: s.games, prefs: Object.assign({}, s.prefs) };
    } catch (e) { /* private mode or blocked storage: play without saving */ }
    return mem;
  }

  function save() {
    // keep the newest 500 games so storage can't grow without limit
    const keys = Object.keys(mem.games).map(Number).sort((a, b) => a - b);
    while (keys.length > 500) delete mem.games[keys.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {}
  }

  // A game record:
  // { n, t0, t1, result: 0 live | 1 won | -1 lost, winStage,
  //   steps: [{ k: "guess" | "reveal" (or "clock", from before 26 Dec 2026), w?: "WORD", at }], close: ["WORD"],
  //   vs?: { name, won, steps: "gr" } the friend who challenged them to this puzzle,
  //   off?: 1 an earlier night played from a challenge: kept out of stats and streaks }
  function game(n) {
    return mem.games[n] || (mem.games[n] = { n, t0: 0, t1: 0, result: 0, winStage: null, steps: [], close: [] });
  }

  function stats(todayN) {
    const done = Object.values(mem.games).filter(g => g.result !== 0 && !g.off);
    const won = done.filter(g => g.result === 1);
    const byStage = [0, 0, 0, 0, 0];
    won.forEach(g => { if (g.winStage != null) byStage[g.winStage]++; });
    const isDone = n => mem.games[n] && mem.games[n].result !== 0 && !mem.games[n].off;
    // streak = nights played in a row, won or lost: back from today, or from yesterday if today isn't finished
    let start = todayN;
    const t = mem.games[todayN];
    if (!t || t.result === 0) start = todayN - 1;
    let current = 0;
    for (let n = start; n >= 1 && isDone(n); n--) current++;
    let longest = 0, run = 0, prev = null;
    done.map(g => g.n).sort((a, b) => a - b).forEach(n => {
      run = prev !== null && n === prev + 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = n;
    });
    return {
      played: done.length,
      winPct: done.length ? Math.round((won.length / done.length) * 100) : 0,
      current, longest, byStage
    };
  }

  function adopt(data) { if (data && data.v === 1 && data.games) mem = data; }

  Object.assign(BY, { store: { load, save, game, stats, adopt, get prefs() { return mem.prefs; }, get data() { return mem; } } });
})();
