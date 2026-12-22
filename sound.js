/* Sound effects, made in the browser (no audio files). On by default; the speaker button mutes and is remembered.
   Browsers only allow sound after the player has tapped or typed, which every sound here follows. */
(function () {
  const store = () => window.BY && window.BY.store;
  let ctx = null, master = null, noiseBuf = null;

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
  const unlock = () => { if (on()) ready(); };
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
    // last seconds of the clock: a quiet tick
    tick: () => play(t => tone(t, 0.04, { wave: "square", f0: 1800, vol: 0.04, attack: 0.002 })),
    on,
    set(v) { const s = store(); if (!s) return; s.prefs.sound = !!v; s.save(); if (v) ready(); }
  };

  window.BY = Object.assign(window.BY || {}, { sound: S });
})();
