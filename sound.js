/* Sound effects, made in the browser (no audio files). On by default; the speaker button mutes and is remembered.
   Browsers only allow sound after the player has tapped or typed, which every sound here follows. */
(function () {
  const store = () => window.BY && window.BY.store;
  let ctx = null, master = null, noiseBuf = null, gestured = false;

  const on = () => { const s = store(); return !(s && s.prefs && s.prefs.sound === false); };

  function ready() {
    if (!on()) return false;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === "suspended") ctx.resume();
      return true;
    } catch (e) { return false; }
  }
  // the first tap or key press unlocks audio for the whole visit
  const unlock = () => { gestured = true; if (on()) ready(); };
  addEventListener("pointerdown", unlock, { passive: true });
  addEventListener("keydown", unlock);

  // a burst of filtered noise: crunches, whooshes, puffs, splashes
  function noise(at, dur, { type = "bandpass", f0 = 1000, f1 = f0, q = 1, vol = 0.5 } = {}) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, at); flt.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(at, Math.random() * 0.5); src.stop(at + dur + 0.05);
  }
  // a tone that slides from one pitch to another
  function tone(at, dur, { wave = "sine", f0 = 440, f1 = f0, vol = 0.3, attack = 0.01 } = {}) {
    const o = ctx.createOscillator(); o.type = wave;
    o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(master); o.start(at); o.stop(at + dur + 0.05);
  }
  const play = fn => { if (ready()) fn(ctx.currentTime + 0.01); };

  /* Dread while you think: waves on the shore and a low drone that deepens with every step he takes.
     Quiet by design; it fades out when the round ends, the page is hidden, or the sound is muted. */
  let amb = null;
  const LEVELS = [   // per step: drone volume, drone pitch, wave volume
    [0.000, 55, 0.05], [0.030, 52, 0.06], [0.050, 49, 0.065], [0.075, 46, 0.07], [0.09, 44, 0.07]
  ];
  function ambient(step) {
    if (!gestured || !ready()) return;
    const t = ctx.currentTime, [dv, df, wv] = LEVELS[Math.max(0, Math.min(4, step))];
    if (!amb) {
      const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1, t + 2); out.connect(master);
      // waves: filtered noise, swelling and falling every eight seconds or so
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
      const wg = ctx.createGain(); wg.gain.value = wv;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
      const lfoAmt = ctx.createGain(); lfoAmt.gain.value = wv * 0.8;
      lfo.connect(lfoAmt); lfoAmt.connect(wg.gain);
      src.connect(lp); lp.connect(wg); wg.connect(out);
      // the drone: two low notes a hair apart, so they beat slowly
      const dg = ctx.createGain(); dg.gain.value = 0.0001; dg.connect(out);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = "sine"; o2.type = "triangle"; o1.frequency.value = df; o2.frequency.value = df * 1.5 + 0.7;
      o1.connect(dg); o2.connect(dg);
      [src, lfo, o1, o2].forEach(n => n.start(t));
      amb = { out, wg, lfoAmt, dg, o1, o2, nodes: [src, lfo, o1, o2], step: -1 };
    }
    if (amb.step === step) return;
    amb.step = step;
    amb.dg.gain.setTargetAtTime(Math.max(dv, 0.0001), t, 1.2);
    amb.o1.frequency.setTargetAtTime(df, t, 1.5);
    amb.o2.frequency.setTargetAtTime(df * 1.5 + 0.7, t, 1.5);
    amb.wg.gain.setTargetAtTime(wv, t, 1.5); amb.lfoAmt.gain.setTargetAtTime(wv * 0.8, t, 1.5);
  }
  function ambientStop() {
    if (!amb || !ctx) return;
    const a = amb, t = ctx.currentTime; amb = null;
    a.out.gain.cancelScheduledValues(t); a.out.gain.setValueAtTime(Math.max(a.out.gain.value, 0.0001), t);
    a.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    a.nodes.forEach(n => { try { n.stop(t + 0.9); } catch (e) {} });
  }

  const S = {
    // Glubbo eats a wrong word: three crunchy bites and a gulp
    // you said it out loud: a soft voice with an echo off the water, then his ears flick up
    voice: () => play(t => {
      [0, 0.16, 0.32].forEach((d, i) => {
        tone(t + d, 0.16, { wave: "triangle", f0: 250, f1: 200, vol: 0.2 * Math.pow(0.45, i) });
        tone(t + d, 0.16, { f0: 750, f1: 600, vol: 0.05 * Math.pow(0.45, i) });
      });
      tone(t + 0.28, 0.08, { f0: 900, f1: 1500, vol: 0.09 });
    }),
    munch: () => play(t => {
      [0, 0.11, 0.22].forEach((d, i) => {
        noise(t + d, 0.07, { f0: 1500 - i * 180, f1: 700, q: 1.4, vol: 0.55 });
        noise(t + d, 0.04, { type: "lowpass", f0: 400, f1: 200, vol: 0.4 });
      });
      tone(t + 0.34, 0.16, { f0: 320, f1: 120, vol: 0.28 });
    }),
    // he moves one step closer: a quick whoosh and a soft thump
    step: () => play(t => {
      noise(t, 0.16, { f0: 300, f1: 1400, q: 0.8, vol: 0.22 });
      tone(t + 0.13, 0.2, { f0: 110, f1: 48, vol: 0.55, attack: 0.005 });
      noise(t + 0.13, 0.06, { type: "lowpass", f0: 500, f1: 150, vol: 0.3 });
    }),
    // a close guess: a curious little two-note blip
    close: () => play(t => {
      tone(t, 0.09, { wave: "triangle", f0: 660, vol: 0.18 });
      tone(t + 0.09, 0.12, { wave: "triangle", f0: 880, vol: 0.18 });
    }),
    // the right word: a sparkly rising chime
    spell: () => play(t => {
      [1047, 1319, 1568, 2093].forEach((f, i) => tone(t + i * 0.07, 0.35, { wave: "triangle", f0: f, vol: 0.16 }));
      tone(t + 0.3, 0.6, { f0: 2637, vol: 0.06 });
    }),
    // banished: a poof, then a splash out at sea
    banish: () => play(t => {
      noise(t, 0.35, { type: "lowpass", f0: 2400, f1: 250, q: 0.7, vol: 0.45 });
      tone(t, 0.25, { f0: 520, f1: 1400, vol: 0.12 });
      noise(t + 0.7, 0.25, { type: "highpass", f0: 1800, f1: 900, vol: 0.28 });
      noise(t + 0.82, 0.3, { type: "bandpass", f0: 900, f1: 400, q: 0.8, vol: 0.2 });
    }),
    // eaten: a big chomp and a satisfied growl
    devour: () => play(t => {
      noise(t, 0.12, { f0: 900, f1: 300, q: 1.2, vol: 0.7 });
      noise(t, 0.1, { type: "lowpass", f0: 300, f1: 80, vol: 0.6 });
      noise(t + 0.2, 0.1, { f0: 800, f1: 300, q: 1.2, vol: 0.5 });
      tone(t + 0.3, 0.55, { wave: "sawtooth", f0: 95, f1: 60, vol: 0.12, attack: 0.05 });
    }),
    // last seconds of the clock: a heartbeat, lub-dub
    heart: () => play(t => {
      tone(t, 0.12, { f0: 70, f1: 42, vol: 0.5, attack: 0.004 });
      tone(t + 0.17, 0.1, { f0: 62, f1: 40, vol: 0.32, attack: 0.004 });
      // phone speakers can't play those low notes: a softer, higher thump on top keeps it audible
      tone(t, 0.09, { wave: "triangle", f0: 170, f1: 95, vol: 0.16, attack: 0.004 });
      tone(t + 0.17, 0.08, { wave: "triangle", f0: 150, f1: 90, vol: 0.1, attack: 0.004 });
    }),
    ambient, ambientStop,
    on,
    set(v) { const s = store(); if (!s) return; s.prefs.sound = !!v; s.save(); if (v) ready(); else ambientStop(); }
  };

  window.BY = Object.assign(window.BY || {}, { sound: S });
})();
