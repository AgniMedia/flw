/* The rules: guesses, stages, win and loss, the result and sharing. */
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
  let gate = false;   // true while the first-visit How to play box is up: the game counts as started when it closes
  let idleAt = 0, nudged = false, sureAt = 0, sureTimer = 0;   // the "Stuck?" nudge, and the second tap on See the answer
  let n = 0, P = null, G = null, busy = false, pending = false, synced = false, newDay = false, shownClues = 0, labelTimer = 0, nextText = "";

  const coarse = matchMedia("(pointer:coarse)");
  const live = () => !!G && G.result === 0;
  const pos = () => (G.result === 1 ? G.winStage : G.result === -1 ? 4 : Math.min(G.steps.length, 4));   // a loss always ends in his jaws
  const cluesShown = () => (live() ? Math.min(G.steps.length + C.START_CLUES, 5) : 5);
  // the button always offers the next bit of help, and the answer only once there is none left
  const revealLabel = () => (cluesShown() < 5 ? "Reveal a clue" : G.steps.length < 4 ? "Show the first letter" : "See the answer");
  const eaten = () => G.steps.filter(s => s.k === "guess").map(s => s.w);
  const say = (t, warn) => { const m = $("msg"); m.textContent = t; m.classList.toggle("warn", !!warn); if ($("hint")) $("hint").classList.toggle("off", !!t); };

  /* ---------- a day's game ---------- */

  async function openDay(num) {
    let p;
    try { p = await BY.loadPuzzle(num); }
    catch (e) { say("Glubbo couldn't fetch tonight's puzzle. Check your connection and refresh the page.", true); return; }
    n = num; P = p; G = store.game(n); newDay = false; shownClues = 0;
    say(""); active();
    // First visit with a puzzle to play: show How to play first.
    if (!helpSeen() && live() && !G.t0) { gate = true; $("helpClose").textContent = "Start"; openHelp(); }
    begin();
    render({ instant: true });
    BY.worldFed.lastNight(n);  // no-op until the feature is switched on
  }

  // For analytics, from this device's own saved games and nothing personal:
  // first = their first ever game; age = nights since that first game; gap = nights since the one before this.
  function visit() {
    const before = Object.values(store.data.games).filter(g => g.t0 && g.n < n).map(g => g.n);
    return before.length ? { first: false, age: n - Math.min(...before), gap: n - Math.max(...before) } : { first: true, age: 0, gap: 0 };
  }

  // A game starts at first sight: not while the page loads in a hidden tab.
  function begin() {
    if (G.t0 || document.hidden || gate) return false;
    G.t0 = BY.now();
    store.save();
    BY.track("started", { n, src, age: visit().age });   // age 0 = first ever game, 1 = next night
    return true;
  }

  function wrong(word, kind) {
    const now = BY.now();
    G.steps.push(word ? { k: kind, w: word, at: now } : { k: kind, at: now });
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
    settle(); active();
    // keep typing after a guess; on a phone, don't pop the keyboard up after a reveal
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

  // A game from an earlier night that was never finished. It counts as a loss if they made a move;
  // just opening the page and leaving doesn't count at all.
  function settleOld(today) {
    let changed = false;
    for (const g of Object.values(store.data.games)) {
      if (g.n >= today || g.result !== 0 || !g.steps.length) continue;
      g.result = -1; g.t1 = g.steps[g.steps.length - 1].at;
      changed = true;
    }
    if (changed) store.save();
  }

  /* ---------- drawing ---------- */

  function render(o = {}) {
    const p = pos(), over = !live(), phase = G.result === 1 ? "won" : G.result === -1 ? "lost" : "live";
    const shown = cluesShown();

    $("cc").textContent = over ? "All five clues" : (shown === 5 ? "All five clues" : `${shown} of 5 clues`);
    sureAt = 0; $("reveal").textContent = revealLabel();
    // Late help, by his step and never by time: the word's length once all five clues are up, its first letter when he's behind you.
    const word = P.answers[0], letter = G.steps.length >= 4;
    $("word").hidden = over || shown < 5;
    $("word").innerHTML = over || shown < 5 ? "" : `<span class="vh">${word.length} letters${letter ? `, starting with ${esc(word[0])}` : ""}</span>` +
      [...word].map((c, i) => `<i aria-hidden="true"${letter && !i ? ` class="got${o.fresh ? " new" : ""}"` : ""}>${letter && !i ? esc(c) : ""}</i>`).join("") +
      `<span aria-hidden="true">${word.length} letters</span>`;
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

    S.show(p, phase, { instant: o.instant });
    $("stage").setAttribute("aria-label", over ? (G.result === 1 ? "Glubbo went poof and splashed back into the sea, and dawn is coming up." : "Glubbo's jaws snapped shut over you.") : ALT[p]);
    clearTimeout(labelTimer);
    if (over) S.label(G.result === 1 ? "Banished" : "He was hungry");
    else if (p === 4 && o.fresh && !S.reduced()) { S.label("Where did he go?"); labelTimer = setTimeout(() => S.label("Behind you"), 1600); }
    else S.label(STAGES[p]);

    mood();

    if (over && !o.holdEnd) renderEnd();
    else if (!over) $("end").hidden = true;
  }

  // Never the clues or the answer: those would spoil today's puzzle.
  // Where Glubbo was when you banished him, by the clue you got it on
  const SHARE_WHERE = ["on the horizon", "in the water", "on the sand", "under the lamp", "right behind me"];

  // The result card. Squares, like other daily puzzles, so it reads as a result at a glance:
  // 🟥 he ate a wrong word · 🟧 he stepped closer without one (a revealed clue) · 🟩 banished · ⬛ steps he never took.
  // Then where he was (a brag or a narrow escape) and your famous last words: never the answer, never a close guess.
  function shareText() {
    const won = G.result === 1, fed = eaten(), last = fed[fed.length - 1];
    const sq = st => (!st ? "⬛" : st.k === "guess" ? "🟥" : "🟧");   // a loss can have unused steps: they asked to see the answer
    const row = [0, 1, 2, 3, 4].map(i => (!won ? sq(G.steps[i]) : i < G.winStage ? sq(G.steps[i]) : i === G.winStage ? "🟩" : "⬛")).join("");
    const streak = store.stats(n).current;
    const lines = [`${C.SHARE_NAME} #${n}` + (streak > 1 ? ` 🔥${streak}` : ""), row];
    if (won) {
      lines.push(`Banished Glubbo ${SHARE_WHERE[G.winStage]}`);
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
    $("endAns").innerHTML = `The word was <b>${esc(P.answers[0])}</b>.`;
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

  // Dread, not alarm: the soundtrack and the struggling lamp follow his step. Nothing counts down.
  function mood() {
    if (!live() || !G.t0 || document.hidden) return;
    const p = G.steps.length;
    snd.ambient(p);
    if (!busy && Math.random() < (p >= 3 ? 0.03 : p >= 2 ? 0.012 : 0)) S.flick();
  }

  // Thinking for a while? A free reminder of the way forward. He looks around, but doesn't move.
  const active = () => { idleAt = Date.now(); nudged = false; };
  function nudge() {
    if (nudged || busy || !G.t0 || document.hidden || document.querySelector("dialog[open]") || Date.now() - idleAt < BY.nudgeMs) return;
    nudged = true;
    S.wiggle();
    if (G.steps.length >= 4) say("Take your time. He only moves when you guess.");
    else { say(" "); $("msg").innerHTML = `Stuck? <button class="inline" type="button" id="nudgeBtn">${revealLabel()}</button> He'll step closer.`; }
  }

  /* ---------- before puzzle #1 ---------- */

  let waiting = false;
  function waitForLaunch() {
    waiting = true;
    ["ccrow", "link", "clues", "word", "form", "hint", "fed", "end"].forEach(id => ($(id).hidden = true));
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
    // At midnight the new puzzle waits behind a button, so it never starts unseen,
    // and a game in progress is finished first.
    if (BY.todayNumber() !== n && !newDay) { newDay = true; if (!live()) nextLine(); }
    if (!live()) { nextLine(); return; }
    if (!G.t0 && begin()) render();
    mood();
    nudge();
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
    if (!live() || busy) return;
    if (G.steps.length >= 4) return seeAnswer();
    BY.track("reveal");
    wrong(null, "reveal");
  }

  // No help left and they'd rather know. Two taps, so a stray one can't end the night.
  function seeAnswer() {
    const now = Date.now();
    if (!sureAt) {
      sureAt = now; $("reveal").textContent = "Tap again to see it";
      clearTimeout(sureTimer);
      sureTimer = setTimeout(() => { if (sureAt && live()) { sureAt = 0; $("reveal").textContent = "See the answer"; } }, 4000);
      return;
    }
    if (now - sureAt < 500) return;   // a double tap is one tap
    end(-1); store.save(); advance(null);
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
    active();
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
    $("msg").addEventListener("click", e => { if (e.target.id === "nudgeBtn") onReveal(); });
    $("guess").addEventListener("input", active);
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
    document.addEventListener("visibilitychange", () => { if (document.hidden) snd.ambientStop(); else { active(); tick(); } });
    addEventListener("pagehide", () => snd.ambientStop());
    addEventListener("storage", e => {
      if (e.key !== C.STORAGE_KEY) return;
      if (waiting || !G) { store.load(); return; }
      if (busy) { synced = true; return; }
      resync();
    });
    addEventListener("pageshow", () => { if (!document.hidden) tick(); });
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
