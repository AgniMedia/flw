/* The rules: guesses, the clock, stages, win and loss, the result and sharing. */
(function () {
  const C = window.BY_CONFIG, BY = window.BY, S = BY.scene, store = BY.store, snd = BY.sound;
  const STAGES = ["On the horizon", "In the water", "On the sand", "Under the lamp", "Behind you"];
  const WHERE = ["On the horizon", "In the water", "On the sand", "Under the lamp", "At my back"];
  const LINES = ["", "He's coming.", "He's closer.", "Don't look away.", "Glubbo's gone. No. He's behind you."];
  const ALT = [
    "A moonlit beach at night. Glubbo, a small round teal sea creature with big eyes, stands far out on the water.",
    "Glubbo is wading in towards the shore, looking around.",
    "Glubbo shuffles on the sand on his stubby tentacles, mouth wide open.",
    "Glubbo leans in under the lamp, huge now, eyes narrowed, drooling.",
    "Glubbo is gone. His open mouth closes in around the edges of the view."
  ];
  // What kind of link tonight's word is, told up front so nobody has to guess the pattern as well as the word
  const LINK = {
    with: "a word that goes with every clue",
    have: "something they all have",
    do: "something they all do",
    kind: "what kind of thing they all are"
  };
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let src = "direct";   // "share" when they arrived on a shared result's link (/play, or /s from launch night)
  let gate = false, lastTick = 0;   // true while the first-visit How to play box holds the clock
  let n = 0, P = null, G = null, busy = false, pending = false, synced = false, newDay = false, shownClues = 0, labelTimer = 0, nextText = "";

  const coarse = matchMedia("(pointer:coarse)");
  const live = () => !!G && G.result === 0;
  const pos = () => (G.result === 1 ? G.winStage : Math.min(G.steps.length, 4));
  const cluesShown = () => (live() ? Math.min(G.steps.length + C.START_CLUES, 5) : 5);
  const eaten = () => G.steps.filter(s => s.k === "guess").map(s => s.w);
  const played = () => G.t1 - G.t0 - (G.pause || 0);   // time on the puzzle, not counting time away
  const say = (t, warn) => { const m = $("msg"); m.textContent = t; m.classList.toggle("warn", !!warn); if ($("hint")) $("hint").classList.toggle("off", !!t); };

  /* ---------- a day's game ---------- */

  async function openDay(num) {
    let p;
    try { p = await BY.loadPuzzle(num); }
    catch (e) { say("Glubbo couldn't fetch tonight's puzzle. Check your connection and refresh the page.", true); return; }
    n = num; P = p; G = store.game(n); newDay = false; shownClues = 0;
    resumeClock(true);   // back after closing the page mid-puzzle
    say("");
    // First visit with a puzzle to play: show How to play, and start the clock only when it closes.
    if (!helpSeen() && live() && !G.t0) { gate = true; $("helpClose").textContent = "Start"; openHelp(); }
    begin();
    render({ instant: true });
    if (live()) catchUp();
    BY.worldFed.lastNight(n);  // no-op until the feature is switched on
  }

  // For analytics, from this device's own saved games and nothing personal:
  // first = their first ever game; age = nights since that first game; gap = nights since the one before this.
  function visit() {
    const before = Object.values(store.data.games).filter(g => g.t0 && g.n < n).map(g => g.n);
    return before.length ? { first: false, age: n - Math.min(...before), gap: n - Math.max(...before) } : { first: true, age: 0, gap: 0 };
  }

  // The clock starts at first sight: not while the page loads in a hidden tab.
  function begin() {
    if (G.t0 || document.hidden || gate) return false;
    G.t0 = BY.now(); G.nextAt = G.t0 + BY.stepMs;
    store.save();
    BY.track("started", { n, src, age: visit().age });   // age 0 = first ever game, 1 = next night
    return true;
  }

  // Away from the game (another app, another tab, or closed): the clock waits for you.
  function pauseClock() {
    snd.ambientStop();
    if (!G || !live() || !G.t0 || G.pausedAt) return;
    G.pausedAt = BY.now(); store.save();
  }
  function resumeClock(quiet) {
    if (!G || !G.pausedAt) return;
    if (live()) { const away = Math.max(0, BY.now() - G.pausedAt); G.nextAt += away; G.pause = (G.pause || 0) + away; }
    G.pausedAt = 0; store.save();
    if (!quiet && live() && !busy) render();
  }

  // Steps the clock owes: one normally, several if the tab was closed or asleep.
  function catchUp() {
    if (!live() || busy || !G.t0 || document.hidden) return;
    const now = BY.now();
    let due = 0, next = G.nextAt;
    while (next <= now && G.steps.length < 5) { G.steps.push({ k: "clock", at: next }); due++; next += BY.stepMs; }
    if (!due) return;
    G.nextAt = Math.max(next, now + 1000);
    if (G.steps.length >= 5) end(-1);
    else if (due > 1) say(`Glubbo moved ${due} times while you were away.`, true);
    else say(pos() === 4 ? "Glubbo moved while you were thinking. He's behind you." : "Glubbo moved while you were thinking. He's searching.", true);
    store.save();
    advance(null);
  }

  function wrong(word, kind) {
    const now = BY.now();
    G.steps.push(word ? { k: kind, w: word, at: now } : { k: kind, at: now });
    G.nextAt = now + BY.stepMs;
    if (G.steps.length >= 5) end(-1);
    else say(word ? `Glubbo heard that, and ate it. ${LINES[Math.min(G.steps.length, 4)]}` : LINES[Math.min(G.steps.length, 4)], true);
    store.save();
    advance(word);
  }

  function end(result) {
    G.result = result; G.t1 = BY.now();
    snd.ambientStop();
    if (result === 1) {
      G.winStage = Math.min(G.steps.length, 4);
      BY.track("won", { n, first: visit().first, stage: G.winStage });
    } else {
      BY.track("lost", { n, first: visit().first });
    }
    say("");
    BY.worldFed.reportEaten(n, eaten());
  }

  // Animate the state that was just saved: swallow the word, cut, show.
  async function advance(word) {
    busy = true;
    const from = Math.min(Math.max(G.steps.length - 1, 0), 4);
    if (word) { snd.voice(); await S.hear($("guess")); await S.feed(word, $("guess"), from); snd.munch(); S.lick(); }
    if (G.result === -1) {
      render({ holdEnd: true });
      snd.devour();
      await S.devour();
      renderEnd();
    } else {
      snd.step();
      await S.cut(() => render({ fresh: true }));
      S.wiggle();
    }
    settle();
    // keep typing after a guess; on a phone, don't pop the keyboard up after a reveal or a clock step
    if (live() && (word || !coarse.matches || document.activeElement === $("guess"))) focusInput();
  }

  // end of an animation: apply anything that changed while it played
  function resync() { store.load(); G = store.game(n); shownClues = 0; render({ instant: true }); }
  function settle() {
    busy = false;
    if (synced) { synced = false; pending = false; resync(); return; }
    if (pending) { pending = false; if (live()) render(); }
  }

  async function win(word) {
    end(1);
    store.save();
    busy = true;
    snd.spell();
    const spell = S.spell(word, $("guess"), G.winStage);   // reads the box's place before the form hides
    $("form").hidden = true;
    $("hint").hidden = true;
    await spell;
    await S.sulk();
    render({ holdEnd: true });
    snd.banish();
    await S.banish(G.winStage);
    renderEnd();
    settle();
  }

  // A game from an earlier night that was never finished: the clock ran out on it.
  function settleOld(today) {
    let changed = false;
    for (const g of Object.values(store.data.games)) {
      if (g.n >= today || !g.t0 || g.result !== 0) continue;
      let next = g.nextAt;
      while (g.steps.length < 5) { g.steps.push({ k: "clock", at: next }); next += BY.stepMs; }
      g.result = -1; g.t1 = g.steps[4].at;
      changed = true;
    }
    if (changed) store.save();
  }

  /* ---------- drawing ---------- */

  function render(o = {}) {
    const p = pos(), over = !live(), phase = G.result === 1 ? "won" : G.result === -1 ? "lost" : "live";
    const shown = cluesShown();

    $("cc").textContent = over ? "All five clues" : (shown === 5 ? "All five clues" : `${shown} of 5 clues`);
    $("reveal").hidden = shown === 5;   // nothing left to reveal, so don't let it cost a step
    $("link").hidden = over || !LINK[P.link];
    $("link").innerHTML = LINK[P.link] ? `Tonight's link: <b>${LINK[P.link]}</b>` : "";
    $("ccrow").hidden = over;
    $("clues").hidden = over;
    $("play").classList.toggle("over", over);
    $("app").classList.toggle("over", over);
    $("clues").innerHTML = P.clues.map((c, i) => i < shown
      ? `<li class="clue${i >= shownClues && shownClues && !o.instant ? " new" : ""}">${esc(c)}</li>`
      : `<li class="clue hid" aria-label="Hidden clue">·</li>`).join("");
    shownClues = shown;

    [...$("track").children].forEach((li, i) => {
      li.className = over && G.result === 1 ? (i <= p ? "on" : "") : i < p ? "on" : i === p ? "now" : "";
      if (i === p && !over) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });

    const fed = eaten();
    $("fed").hidden = over || !fed.length;
    $("fed").innerHTML = fed.length ? `<span>Fed to Glubbo:</span> ${fed.map(w => `<s>${esc(w)}</s>`).join(", ")}` : "";

    $("form").hidden = over;
    $("hint").hidden = over;
    $("hint").textContent = `Every ${Math.round(BY.stepMs / 1000)} seconds, or with every wrong word he hears, Glubbo takes a step${shown < 5 ? " and you see the next clue" : " closer"}. Close guesses are only whispers, so they're free.`;
    $("tbar").hidden = over;

    S.show(p, phase, { instant: o.instant });
    $("stage").setAttribute("aria-label", over ? (G.result === 1 ? "Glubbo went poof and splashed back into the sea, and dawn is coming up." : "Glubbo's jaws snapped shut over you.") : ALT[p]);
    clearTimeout(labelTimer);
    if (over) S.label(G.result === 1 ? "Banished" : "He was hungry");
    else if (p === 4 && o.fresh && !S.reduced()) { S.label("Where did he go?"); labelTimer = setTimeout(() => S.label("Behind you"), 1600); }
    else S.label(STAGES[p]);

    if (!over && p < 4) S.creep(!G.t0 ? 0 : BY.stepMs - (G.nextAt - BY.now()), BY.stepMs);
    clock();

    if (over && !o.holdEnd) renderEnd();
    else if (!over) $("end").hidden = true;
  }

  // Never the clues or the answer: those would spoil today's puzzle.
  // Where Glubbo was when you banished him, by the clue you got it on
  const SHARE_WHERE = ["on the horizon", "in the water", "on the sand", "under the lamp", "right behind me"];

  // The result card. Squares, like other daily puzzles, so it reads as a result at a glance:
  // 🟥 he ate a wrong word · 🟧 he stepped closer without one (clock, or a revealed clue) · 🟩 banished · ⬛ steps he never took.
  // Then where he was (a brag or a narrow escape) and your famous last words: never the answer, never a close guess.
  function shareText() {
    const won = G.result === 1, fed = eaten(), last = fed[fed.length - 1];
    const sq = st => (st && st.k === "guess" ? "🟥" : "🟧");
    const row = [0, 1, 2, 3, 4].map(i => (!won ? sq(G.steps[i]) : i < G.winStage ? sq(G.steps[i]) : i === G.winStage ? "🟩" : "⬛")).join("");
    const streak = store.stats(n).current;
    const lines = [`${C.SHARE_NAME} #${n}` + (streak > 1 ? ` 🔥${streak}` : ""), row];
    if (won) {
      lines.push(`Banished Glubbo ${SHARE_WHERE[G.winStage]} · ${BY.fmtTime(played())}`);
      if (last) lines.push(`My famous last words were nearly "${last}"`);
    } else {
      lines.push(`Glubbo ate me. My famous last words: ${last ? `"${last}"` : "…nothing."}`);
    }
    lines.push(`${C.DOMAIN}/play`);
    return lines.join("\n");
  }

  // Phones get their own share menu; desktops, and anything without one, copy to the clipboard.
  const nativeShare = () => !!navigator.share && matchMedia("(pointer:coarse)").matches;
  const shareLabel = () => (nativeShare() ? "Share" : "Copy result");

  function renderEnd() {
    const won = G.result === 1, fed = eaten();
    $("endTitle").textContent = won ? "Banished Glubbo! He'll be back tomorrow." : "Those really were your famous last words.";
    $("endTitle").className = won ? "won" : "lost";
    $("endAns").innerHTML = `The word was <b>${esc(P.answers[0])}</b>.` + (won ? ` You said it in ${BY.fmtTime(played())}.` : "");
    $("whys").innerHTML = P.clues.map((c, i) => `<li><b>${esc(c)}</b><span>${esc(P.why[i] || "")}</span></li>`).join("");
    $("endFed").textContent = won
      ? (fed.length ? `Nearly your last words: ${fed.join(", ")}.` : "No last words tonight. Glubbo went hungry.")
      : (fed.length ? `Your last words were ${fed.join(", ")}.` : "Your last words: silence. Glubbo didn't mind.");
    const st = store.stats(BY.todayNumber());
    // nights played, won or lost: losing never costs the streak, only a missed night does
    $("streak").textContent = st.current > 1 ? `🔥 ${st.current} nights in a row` : "🔥 Night 1. Come back tomorrow to start a streak.";
    const t = shareText();
    $("share").textContent = t;
    $("shareBtn").textContent = shareLabel();
    // Desktops have no share menu, so offer the usual places directly. Phones use their own menu.
    $("shareTo").hidden = nativeShare();
    if (!nativeShare()) {
      const e = encodeURIComponent;
      $("toWa").href = "https://wa.me/?text=" + e(t);
      $("toX").href = "https://twitter.com/intent/tweet?text=" + e(t);
      $("toMail").href = "mailto:?subject=" + e(`${C.SHARE_NAME} #${n}`) + "&body=" + e(t);
    }
    const wasHidden = $("end").hidden;
    $("end").hidden = false;
    nextLine();
    if (wasHidden) {
      $("sr").textContent = `${$("endTitle").textContent} ${$("endAns").textContent}`;
      if (document.activeElement === $("guess") || document.activeElement === document.body) $("endTitle").focus({ preventScroll: true });
    }
  }

  function nextLine() {
    if (live()) return;
    const el = $("next");
    if (newDay) {
      if (!el.querySelector("button")) el.innerHTML = `<button class="btn ghost" type="button" id="tonight">Tonight's puzzle is ready</button>`;
    } else {
      const t = BY.fmtClock(BY.msToMidnight());
      if (t !== nextText) { nextText = t; el.innerHTML = `Glubbo returns in <b>${t}</b>`; }
    }
  }

  function clock() {
    if (!live()) return;
    const left = G.t0 ? Math.max(0, G.nextAt - BY.now()) : BY.stepMs;
    $("tfill").style.transform = `scaleX(${(left / BY.stepMs).toFixed(4)})`;
    const secs = Math.ceil(left / 1000);
    $("tlabel").textContent = `Glubbo will find you in ${secs}s`;
    // dread, not alarm: the soundtrack follows his step; the timer alone carries the time pressure
    const going = G.t0 && !G.pausedAt && !document.hidden;
    if (going) snd.ambient(G.steps.length);
    if (G.t0 && !busy && secs <= 5 && secs > 0 && secs !== lastTick) snd.tick();   // the last five seconds tick, quietly
    lastTick = secs;
    const urgent = G.t0 && left < 8000;
    $("tbar").classList.toggle("urgent", !!urgent);
    // the lamp struggles as he gets close
    const p = G.steps.length, chance = (p >= 3 ? 0.03 : p >= 2 ? 0.012 : 0) + (urgent && p >= 1 ? 0.02 : 0);
    if (going && !busy && Math.random() < chance) S.flick();
  }

  /* ---------- before puzzle #1 ---------- */

  let waiting = false;
  function waitForLaunch() {
    waiting = true;
    ["ccrow", "link", "clues", "form", "hint", "fed", "tbar", "end"].forEach(id => ($(id).hidden = true));
    $("soon").hidden = false;
    const [y, m, d] = C.LAUNCH_DATE.split("-").map(Number);
    $("launchDay").textContent = new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    S.show(0, "live", { instant: true });
    S.label("On the horizon");
    soonLine();
  }
  function soonLine() {
    const el = $("soonNext");
    if (BY.prelaunch()) {
      const t = BY.fmtClock(BY.msToLaunch());
      if (t !== nextText) { nextText = t; el.innerHTML = `Glubbo arrives in <b>${t}</b>`; }
    } else if (!el.querySelector("button")) {
      el.innerHTML = `<button class="btn" type="button" id="first">Play puzzle #1</button>`;
    }
  }

  /* ---------- the main loop ---------- */

  function tick() {
    S.setWinter(BY.winter());   // launch-week snow switches itself off after 6 Jan
    if (waiting) { soonLine(); return; }
    if (!G) return;
    // At midnight the new puzzle waits behind a button, so its clock never starts unseen,
    // and a game in progress is finished first.
    if (BY.todayNumber() !== n && !newDay) { newDay = true; if (!live()) nextLine(); }
    if (!live()) { nextLine(); return; }
    if (!G.t0 && begin()) render();
    clock();
    if (!busy && G.nextAt <= BY.now()) catchUp();
  }

  /* ---------- input ---------- */

  function focusInput() {
    if (!live() || document.querySelector("dialog[open]")) return;
    $("guess").focus({ preventScroll: true });
  }

  function onGuess(e) {
    e.preventDefault();
    if (!live()) return;
    const input = $("guess"), v = BY.clean(input.value);
    if (!v) { say("Type a word first."); return focusInput(); }
    if (busy) return;                       // it's still moving; keep the word in the box
    input.value = "";
    if (G.steps.some(s => s.w && BY.matches(v, [s.w])) || BY.matches(v, G.close)) { say("You already tried that."); return focusInput(); }
    if (BY.matches(v, P.answers)) { win(v); return; }
    if (BY.solvesAsPhrase(v, P)) { win(P.answers[0]); return; }   // the whole phrase: they've got it
    if (BY.matches(v, P.close)) {
      G.close.push(v); store.save(); snd.close();
      say(`${v} is close. You only whispered it, so Glubbo didn't hear. Not quite the word, though.`);
      return focusInput();
    }
    wrong(v, "guess");
  }

  function onReveal() {
    if (!live() || busy || cluesShown() === 5) return;
    BY.track("reveal");
    wrong(null, "reveal");
  }

  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = t; ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
      document.body.appendChild(ta); ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length);
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {}
      ta.remove(); return ok;
    }
  }

  // One text value with the link on its last line: some apps drop the text if a separate url is passed.
  async function share() {
    const t = shareText(), b = $("shareBtn");
    if (nativeShare()) {
      try { await navigator.share({ text: t }); BY.track("share_click", { method: "native" }); return; }
      catch (e) { if (e && e.name === "AbortError") { BY.track("share_click", { method: "native" }); return; } }   // they closed the menu
    }
    const ok = await copyText(t);
    BY.track("share_click", { method: "copy" });
    b.textContent = ok ? "Copied!" : "Copy the text below";
    if (!ok) $("share").hidden = false;
    setTimeout(() => (b.textContent = shareLabel()), 1800);
  }

  const helpSeen = () => !!store.prefs.seenHelp || Object.values(store.data.games).some(g => g.t0);
  function helpClosed() {
    if (!gate) return;
    gate = false;
    $("helpClose").textContent = "Back to it";
    store.prefs.seenHelp = true;
    store.save();
    if (G && live() && begin()) render();
    focusInput();
  }

  // speaker icon: on, or crossed out when muted
  function soundIcon() {
    const on = snd.on(), b = $("soundBtn");
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Sound on. Tap to mute" : "Sound off. Tap to turn on");
    b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  }

  function openHelp() {
    $("helpSecs").textContent = Math.round(BY.stepMs / 1000);
    openDlg($("help"));
    $("helpClose").focus({ preventScroll: true });
    $("help").scrollTop = 0;   // start at the title, even on short phones
    BY.track("help_open");
  }


  function openStats() {
    const st = store.stats(BY.todayNumber());
    $("statsNums").innerHTML = [[st.played, "Played"], [st.winPct + "%", "Banished"], [st.current, "Streak"], [st.longest, "Best streak"]]
      .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("");
    const max = Math.max(1, ...st.byStage);
    const tn = store.game(BY.todayNumber()), now = tn && tn.result === 1 ? tn.winStage : -1;
    $("statsDist").innerHTML = STAGES.map((s, i) => `<li${i === now ? ' class="now"' : ""}><span>${WHERE[i]}</span><i><u style="transform:scaleX(${(st.byStage[i] / max).toFixed(3)})"></u><em>${st.byStage[i]}</em></i></li>`).join("");
    for (const d of document.querySelectorAll("dialog[open]")) closeDlg(d);
    openDlg($("statsDlg"));
    $("statsClose").focus();
  }

  function openDlg(d) {
    if (typeof d.showModal === "function") d.showModal();
    else { d.classList.add("fallback"); d.setAttribute("open", ""); }
  }
  function closeDlg(d) {
    if (typeof d.close === "function") d.close();
    else { d.removeAttribute("open"); if (d.id === "help") helpClosed(); focusInput(); }
  }

  // Size the page to the visible area, which shrinks on phones when the keyboard opens.
  function fit() {
    const vv = window.visualViewport, root = document.documentElement.style;
    if (!vv || Math.abs(vv.scale - 1) < 0.01) {   // ignore pinch-zoom
      root.setProperty("--vvh", Math.round(vv ? vv.height : innerHeight) + "px");
      root.setProperty("--vvtop", Math.round(vv ? vv.offsetTop : 0) + "px");
    }
    const kb = coarse.matches && document.activeElement === $("guess");
    if ($("app").classList.contains("kb") !== kb) { $("app").classList.toggle("kb", kb); S.setStrip(kb); }
    if (kb) {   // keep the input in view inside the play area, without scrolling the page
      const play = $("play"), f = $("form");
      if (f.offsetTop + f.offsetHeight > play.scrollTop + play.clientHeight) play.scrollTop = f.offsetTop + f.offsetHeight - play.clientHeight;
    }
  }

  function bind() {
    fit();
    if (window.visualViewport) { visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", fit); }
    addEventListener("resize", fit);
    $("guess").addEventListener("focus", () => { if (coarse.matches) scrollTo(0, 0); setTimeout(fit, 60); });
    $("guessBtn").addEventListener("pointerdown", e => { if (document.activeElement === $("guess")) e.preventDefault(); });  // keep the keyboard up
    $("guess").addEventListener("blur", () => setTimeout(fit, 60));
    $("form").addEventListener("submit", onGuess);
    $("reveal").addEventListener("click", onReveal);
    $("helpBtn").addEventListener("click", openHelp);
    $("helpClose").addEventListener("click", () => closeDlg($("help")));
    $("help").addEventListener("close", helpClosed);   // the button, Esc, or a tap outside
    $("helpStats").addEventListener("click", openStats);
    $("statsBtn").addEventListener("click", openStats);
    $("statsClose").addEventListener("click", () => closeDlg($("statsDlg")));
    for (const d of document.querySelectorAll("dialog")) {
      d.addEventListener("close", focusInput);
      d.addEventListener("click", e => { if (e.target === d) closeDlg(d); });  // the backdrop: the dialog has no padding of its own
    }
    $("shareBtn").addEventListener("click", share);
    $("soundBtn").addEventListener("click", () => { snd.set(!snd.on()); soundIcon(); });
    for (const [id, method] of [["toWa", "whatsapp"], ["toX", "x"], ["toMail", "email"]])
      $(id).addEventListener("click", () => BY.track("share_click", { method }));
    $("next").addEventListener("click", e => { if (e.target.id === "tonight") { src = "direct"; openDay(BY.todayNumber()); } });
    $("soonNext").addEventListener("click", e => {
      if (e.target.id !== "first") return;
      waiting = false; $("soon").hidden = true; $("ccrow").hidden = $("clues").hidden = false;
      openDay(BY.todayNumber());
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) pauseClock(); else { resumeClock(); tick(); } });
    addEventListener("pagehide", pauseClock);
    addEventListener("storage", e => {
      if (e.key !== C.STORAGE_KEY) return;
      if (waiting || !G) { store.load(); return; }
      if (busy) { synced = true; return; }
      resync();
    });
    addEventListener("pageshow", () => { if (!document.hidden) { resumeClock(); tick(); } });
  }

  function start(hot) {
    store.load();
    if (hot && hot.v === 1) store.adopt(hot);
    try { window.claude?.hot?.snapshot?.(() => store.data); } catch (e) {}
    if (/^\/(s|play)\/?$/.test(location.pathname)) {   // a shared link (/play, or /s from launch night): note it, then show the plain address
      src = "share";
      BY.track("share_visit");
      try { history.replaceState(null, "", "/" + location.search); } catch (e) {}
    }
    document.title = C.SITE_NAME;
    $("siteName").textContent = C.SITE_NAME;
    $("tagline").textContent = C.TAGLINE;
    S.mount($("stage"));
    soundIcon();
    S.setWinter(BY.winter());
    bind();
    if (BY.prelaunch()) waitForLaunch();
    else { settleOld(BY.todayNumber()); openDay(BY.todayNumber()); }
    setInterval(tick, 250);
    if (matchMedia("(pointer:fine)").matches) focusInput();
  }

  // for tests and the console
  BY.game = { get state() { return G; }, get number() { return n; }, get busy() { return busy; }, shareText, tick, openDay };

  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
})();
