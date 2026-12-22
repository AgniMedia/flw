/*
  The beach, the lamp and the thing that comes out of the sea.
  Everything that moves is moved with transform or opacity only.
  Public API (window.BY.scene):
    mount(el)                        build the scene inside el
    show(pos, phase, {instant})      pos 0-4, phase "live" | "won" | "lost"
    cut(fn)                          jump cut: blackout, lamp flicker, shake, then fn()
    feed(word, fromEl, pos)          a wrong word flies into its mouth (Promise)
    spell(word, fromEl, pos)         the right word glows and flies at him as sparkles (Promise)
    creep(elapsedMs, totalMs)        restart the slow creep within the current stage
    sulk(), banish(pos)              the win: a sulky face, then a poof and a splash (Promises)
    hear(fromEl)                     a wrong word is spoken: ripples, ears up, he turns to you (Promise)
    wiggle(), lick()                 little moods after it moves closer or eats
    setStrip(on)                     keyboard open: keep its face in the thin strip
    devour()                         the loss sequence (Promise)
    label(text)                      the stage label in the corner
*/
(function () {
  const BY = window.BY;
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => RM.matches;
  const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
  const r1 = n => Math.round(n * 10) / 10;

  // Where it stands at each stage: feet position in the 1000x760 scene, and size.
  const SPOT = [
    { x: 690, y: 393, s: 0.36 },    // on the horizon, standing on the water in the moon's path
    { x: 610, y: 528, s: 1.05 },    // in the water, half under
    { x: 560, y: 668, s: 2.0 },     // on the sand
    { x: 470, y: 790, s: 3.5 },     // under the lamp, filling the view
    null                            // behind you
  ];
  const WATERLINE = 495;            // stage 1 is cut off here

  /* ---------- the creature: small, round, big-eyed, and far too much mouth ---------- */

  const BODY_D = "M0 -136C40 -136 63 -104 63 -70C63 -30 37 -8 0 -8C-37 -8-63 -30-63 -70C-63 -104-40 -136 0 -136Z";
  const SKIN = "#1f5a63", SKIN_DARK = "#164249";   // deep teal

  function curve(p0, c, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]];
  }
  // A mouth almost as wide as it is, lined with small neat teeth.
  function mouth() {
    const L = [-54, -64], R = [54, -64], top = [0, -52], bot = [0, 0];
    let up = "", lo = "";
    for (let i = 0; i < 17; i++) {
      const t = 0.05 + (i / 16) * 0.9, [x, y] = curve(L, top, R, t);
      up += `M${r1(x - 2.2)} ${r1(y + 0.6)}L${r1(x)} ${r1(y + 5.4)}L${r1(x + 2.2)} ${r1(y + 0.6)}Z`;
    }
    for (let i = 0; i < 12; i++) {
      const t = 0.14 + (i / 11) * 0.72, [x, y] = curve(L, bot, R, t);
      lo += `M${r1(x - 2)} ${r1(y - 0.5)}L${r1(x)} ${r1(y - 4.6)}L${r1(x + 2)} ${r1(y - 0.5)}Z`;
    }
    return `<g class="mouth">
      <path d="M${L}Q${top} ${R}Q${bot} ${L}Z" fill="#1a0b10"/>
      <ellipse cx="0" cy="-37" rx="19" ry="6.5" fill="#c4566c"/>
      <path d="${up}" fill="#efe9da"/><path d="${lo}" fill="#e2dccb"/>
    </g>`;
  }

  function eye(cx) {
    const cy = -94;
    return `<g class="eye">
      <ellipse class="white" cx="${cx}" cy="${cy}" rx="16" ry="18" fill="#f1efe6"/>
      <g class="pupil"><g class="look">
        <circle class="iris" cx="${cx}" cy="${cy + 1}" r="10.5" fill="#e2483d"/>
        <circle cx="${cx}" cy="${cy + 1}" r="6.6" fill="#120a0a"/>
        <circle cx="${cx - 3}" cy="${cy - 3}" r="2.7" fill="#fff"/><circle cx="${cx + 3}" cy="${cy + 4}" r="1.2" fill="#fff"/>
      </g></g>
      <ellipse class="lid" cx="${cx}" cy="${cy}" rx="17" ry="19" fill="${SKIN}"/>
    </g>`;
  }

  function creature() {
    return `
      <ellipse class="cshadow" cx="0" cy="0" rx="46" ry="5" fill="#000"/>
      <g class="cr dark">
        <g class="tents" fill="${SKIN_DARK}">${[[-42, -22, 18], [-21, -14, 7], [0, -11, 0], [21, -14, -7], [42, -22, -18]].map(([x, y, a], i) =>
          `<g transform="rotate(${a} ${x} ${y})"><path class="tent t${i}" d="M${x - 9} ${y}C${x - 10} ${y + 12} ${x - 6} ${y + 19} ${x} ${y + 19}C${x + 6} ${y + 19} ${x + 10} ${y + 12} ${x + 9} ${y}Z"/></g>`).join("")}</g>
        <g class="bob"><g class="hd">
          <g class="ears" fill="${SKIN_DARK}"><ellipse cx="-60" cy="-56" rx="9" ry="17" transform="rotate(28 -60 -56)"/><ellipse cx="60" cy="-56" rx="9" ry="17" transform="rotate(-28 60 -56)"/></g>
          <path d="${BODY_D}" fill="${SKIN}"/>
          <ellipse cx="-25" cy="-117" rx="17" ry="8" fill="#5fa3ad" opacity=".45" transform="rotate(-24 -25 -117)"/>
          <path class="rim" d="M0 -136C-40 -136-63 -104-63 -70C-63 -30-37 -8 0 -8" fill="none" stroke="#bfe0e0" stroke-width="2.4"/>
          <g class="face">
${eye(-23)}${eye(23)}
          <g class="hungrylid"><g fill="${SKIN}"><path d="M-41 -116H-4V-99C-16 -101-32 -106-41 -110Z"/><path d="M41 -116H4V-99C16 -101 32 -106 41 -110Z"/></g></g>
          <g class="sulklid" fill="${SKIN}"><path d="M-42 -118H-4V-96L-42 -108Z"/><path d="M42 -118H4V-96L42 -108Z"/></g>
          ${mouth()}
          <g class="sulkmouth"><path d="M-17 -36Q0 -50 17 -36" fill="none" stroke="#120a0a" stroke-width="4.5" stroke-linecap="round"/></g>
          <path class="licktongue" d="M12 -61C18 -76 36 -78 42 -64C38 -57 24 -56 12 -61Z" fill="#c4566c"/>
          <path class="drool" d="M34 -40C34 -32 38 -25 34 -18C30 -25 32 -32 34 -40Z" fill="#bfe0e6"/>
          </g>
        </g></g>
      </g>`;
  }

  /* ---------- the beach ---------- */

  function stars() {
    let s = "", seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 1000, y = rnd() * 330, r = rnd() < 0.15 ? 1.4 : 0.8;
      s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`;
    }
    return s;
  }
  function glitter() {
    const s = ["", ""]; let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const t = rnd(), y = 384 + t * t * 190, half = 26 + t * t * 90, x = 702 + (rnd() * 2 - 1) * half, w = 6 + rnd() * 18 * (0.4 + t);
      s[i % 2] += `<rect x="${r1(x - w / 2)}" y="${r1(y)}" width="${r1(w)}" height="${(1 + t * 1.6).toFixed(1)}" rx="1"/>`;
    }
    return `<g class="g0">${s[0]}</g><g class="g1">${s[1]}</g>`;
  }

  const SCENE = `
  <svg class="world" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05090c"/><stop offset=".55" stop-color="#0d1a20"/><stop offset="1" stop-color="#22363d"/></linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2d34"/><stop offset="1" stop-color="#0a1418"/></linearGradient>
      <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3536"/><stop offset=".45" stop-color="#1b2425"/><stop offset="1" stop-color="#0c1213"/></linearGradient>
      <linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8946a" stop-opacity="0"/><stop offset=".75" stop-color="#e8946a" stop-opacity=".55"/><stop offset="1" stop-color="#ffc58f" stop-opacity=".95"/></linearGradient>
      <linearGradient id="dawnSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8946a" stop-opacity=".45"/><stop offset="1" stop-color="#e8946a" stop-opacity="0"/></linearGradient>
      <radialGradient id="moonHalo"><stop offset="0" stop-color="#dfe8e4" stop-opacity=".5"/><stop offset=".35" stop-color="#cfdad6" stop-opacity=".16"/><stop offset="1" stop-color="#cfdad6" stop-opacity="0"/></radialGradient>
      <radialGradient id="bloodHalo"><stop offset="0" stop-color="#b8442f" stop-opacity=".55"/><stop offset=".35" stop-color="#8e2f22" stop-opacity=".2"/><stop offset="1" stop-color="#8e2f22" stop-opacity="0"/></radialGradient>
      <radialGradient id="bloodFace" cx=".42" cy=".4"><stop offset="0" stop-color="#d98a68"/><stop offset=".6" stop-color="#a9432e"/><stop offset="1" stop-color="#6f2219"/></radialGradient>
      <radialGradient id="moonFace" cx=".42" cy=".4"><stop offset="0" stop-color="#f4f7f2"/><stop offset="1" stop-color="#c8d3ce"/></radialGradient>
      <radialGradient id="lampHalo"><stop offset="0" stop-color="#f3eedc" stop-opacity=".55"/><stop offset=".25" stop-color="#e9e3cc" stop-opacity=".18"/><stop offset="1" stop-color="#e9e3cc" stop-opacity="0"/></radialGradient>
      <radialGradient id="pool" cx=".5" cy=".5"><stop offset="0" stop-color="#d9d4bf" stop-opacity=".28"/><stop offset="1" stop-color="#d9d4bf" stop-opacity="0"/></radialGradient>
      <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ece6cf" stop-opacity=".22"/><stop offset="1" stop-color="#ece6cf" stop-opacity="0"/></linearGradient>
      <radialGradient id="fog"><stop offset="0" stop-color="#a9bcc0" stop-opacity=".22"/><stop offset=".6" stop-color="#a9bcc0" stop-opacity=".08"/><stop offset="1" stop-color="#a9bcc0" stop-opacity="0"/></radialGradient>
      <clipPath id="wade"><rect x="-100" y="-100" width="1200" height="${WATERLINE + 100}"/></clipPath>
    </defs>

    <g class="L far"><g class="drift">
      <rect x="-60" y="-40" width="1120" height="440" fill="url(#sky)"/>
      <g fill="#dfe8e4">${stars()}</g>
      <circle cx="702" cy="150" r="190" fill="url(#moonHalo)"/>
      <circle cx="702" cy="150" r="44" fill="url(#moonFace)"/>
      <g class="blood"><circle cx="702" cy="150" r="190" fill="url(#bloodHalo)"/><circle cx="702" cy="150" r="44" fill="url(#bloodFace)"/></g>
      <path d="M690 134a6 6 0 1 0 1 0ZM716 162a4 4 0 1 0 1 0ZM704 172a3 3 0 1 0 1 0Z" fill="#b5c1bc" opacity=".5"/>
      <g class="clouds" fill="#0b161b" opacity=".85">
        <path d="M480 118c40-14 90-10 130 2c30-8 70-6 96 6c-60 10-170 14-226-8Z"/>
        <path d="M760 214c40-10 100-8 140 2c20-4 50-2 70 4c-70 8-150 8-210-6Z"/>
      </g>
      <rect class="dawn" x="-60" y="170" width="1120" height="212" fill="url(#dawn)"/>
    </g></g>

    <g class="L mid"><g class="drift">
      <rect x="-60" y="380" width="1120" height="400" fill="url(#sea)"/>
      <rect class="dawn" x="-60" y="380" width="1120" height="120" fill="url(#dawnSea)"/>
      <path d="M-60 380H1060" stroke="#4d646b" stroke-width="1.4"/>
      <g fill="#dfe8e4" class="glitter">${glitter()}</g>
      <g stroke="#2e4650" stroke-width="1.2" fill="none" opacity=".7">
        <path d="M40 420c40-4 80 4 120 0M260 450c50-5 100 5 150 0M80 500c60-6 120 6 180 0M820 440c40-4 80 4 120 0M460 520c50-5 100 5 150 0"/>
      </g>
      <g class="fog f1"><ellipse cx="300" cy="408" rx="700" ry="38" fill="url(#fog)"/><ellipse cx="1300" cy="420" rx="600" ry="34" fill="url(#fog)"/></g>
    </g></g>

    <g class="L near"><g class="drift">
      <g class="ripples" fill="none" stroke="#9fb3b4" stroke-width="1.2">
        <ellipse cx="604" cy="${WATERLINE}" rx="22" ry="3.2" opacity=".55"/><ellipse class="rp2" cx="604" cy="${WATERLINE}" rx="34" ry="5" opacity=".3"/>
      </g>
      <path d="M-60 598C120 578 300 606 470 594C640 582 820 604 1060 588V800H-60Z" fill="url(#sand)"/>
      <path d="M-60 606C140 590 320 612 500 602C680 592 860 610 1060 598" stroke="#3a4b4f" stroke-width="9" fill="none" opacity=".55"/>
      <path class="foam" d="M-60 597C120 577 300 605 470 593C640 581 820 603 1060 587" stroke="#b7c7c6" stroke-width="2.2" fill="none" opacity=".45"/>
      <g class="wint" fill="#d9e5e8">
        <path d="M-60 604C120 584 300 612 470 600C640 588 820 610 1060 594V618C820 632 640 610 470 622C300 634 120 606 -60 626Z" opacity=".55"/>
        <path d="M-60 612C60 600 140 606 220 616C150 622 60 620 -60 630Z M560 606C660 596 760 600 860 610C780 618 660 618 560 614Z" opacity=".75"/>
      </g>

      <g class="lamp">
        <path class="lit cone" d="M270 318L178 760H500Z" fill="url(#cone)"/>
        <ellipse class="lit pool" cx="300" cy="712" rx="230" ry="44" fill="url(#pool)"/>
        <path d="M232 770V300C232 280 246 268 268 268H286" stroke="#05090b" stroke-width="10" fill="none"/>
        <path d="M228 770V300" stroke="#2a3a41" stroke-width="2" opacity=".6"/>
        <path d="M270 268h32l-6 18h-20Z" fill="#05090b"/>
        <circle class="lit" cx="286" cy="292" r="120" fill="url(#lampHalo)"/>
        <ellipse class="lit bulb" cx="286" cy="290" rx="8" ry="5" fill="#fbf6e6"/>
        <g class="wint frost" fill="#e4eef1">
          <path d="M266 270C272 260 300 258 308 266C304 270 290 270 266 272Z"/>
          <path d="M228 302C230 286 238 276 250 272L252 276C242 282 236 292 234 304Z" opacity=".8"/>
          <path d="M278 286l2 9 2-9ZM288 286l1.6 12 1.6-12ZM298 285l1.4 7 1.4-7ZM236 330l1.5 8 1.5-8Z"/>
          <path d="M227 360V770" stroke="#e4eef1" stroke-width="2" opacity=".35"/>
        </g>
      </g>

      <g class="creature">
        <g class="cpos" transform="translate(690 393) scale(.36)">
          <g class="creep"><g class="twitch">${creature()}</g></g>
        </g>
      </g>
      <g class="fx"></g>
      <g class="fog f2"><ellipse cx="200" cy="640" rx="620" ry="42" fill="url(#fog)"/><ellipse cx="1150" cy="660" rx="560" ry="40" fill="url(#fog)"/></g>
    </g></g>

    <g class="L front"><g class="drift" fill="#03070a">
      <g class="wint" fill="#c9d6da" opacity=".7"><path d="M-60 704C-20 694 20 672 60 676C90 666 120 684 150 704C110 696 70 684 40 690C10 694 -30 706 -60 712Z"/><path d="M1060 694C1030 688 1000 704 970 698C950 702 935 712 925 722C950 712 990 706 1060 702Z"/></g>
      <path d="M-60 760V700C-20 690 20 668 60 672C90 662 120 680 150 700C170 712 180 740 200 760Z"/>
      <path d="M1060 760V690C1030 684 1000 700 970 694C940 700 920 720 900 760Z"/>
      <path d="M40 676l-6-40M52 674l4-46M64 678l10-34M920 696l-8-36M934 694l2-44M948 698l10-30" stroke="#03070a" stroke-width="3" stroke-linecap="round"/>
    </g></g>
  </svg>`;

  /* ---------- overlays: hands, shadow, jaws ---------- */

  // Its little paws, reaching up from behind you: soft, round, with small sharp claws.
  function hand() {
    const fingers = [[78, 168, -0.3], [122, 150, -0.05], [166, 160, 0.22]];
    const toes = fingers.map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="18" ry="27" transform="rotate(${r1(a * 57.3)} ${x} ${y})"/>`).join("");
    const claws = fingers.map(([x, y, a]) => {
      const tx = x + Math.sin(a) * 30, ty = y - Math.cos(a) * 30;
      return `<path d="M${r1(tx - 6)} ${r1(ty + 6)}Q${r1(tx + Math.sin(a) * 14)} ${r1(ty - 14)} ${r1(tx + 7)} ${r1(ty + 2)}Z"/>`;
    }).join("");
    const shape = col => `<g fill="${col}"><path d="M70 380C74 320 80 268 92 236H160C170 268 176 320 180 380Z"/><ellipse cx="124" cy="214" rx="66" ry="54"/>${toes}</g>`;
    return `<svg viewBox="0 0 260 380" preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false">
      <g transform="translate(-2.5 -2)">${shape("#5fa3ad")}</g>
      ${shape("#1f5a63")}
      <g fill="#2a6f79"><ellipse cx="124" cy="226" rx="30" ry="20"/><circle cx="80" cy="182" r="8"/><circle cx="122" cy="166" r="8"/><circle cx="163" cy="176" r="8"/></g>
      <g fill="#efe9da">${claws}</g>
    </svg>`;
  }

  function jaw(lower) {
    // its own mouth, from the inside: rows of small, neat teeth, and a tongue
    let teeth = "", seed = lower ? 11 : 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gumY = x => 214 + 36 * Math.sin(Math.PI * (x / 1000));
    for (let x = 22 + (lower ? 24 : 0); x < 1000; x += 46) {
      const w = 34, len = 46 + rnd() * 16, g = gumY(x);
      teeth += `M${r1(x - w / 2)} ${r1(g - 16)}L${r1(x - w / 2 + 2)} ${r1(g + len * 0.5)}Q${r1(x)} ${r1(g + len * 1.25)} ${r1(x + w / 2 - 2)} ${r1(g + len * 0.5)}L${r1(x + w / 2)} ${r1(g - 16)}Z`;
    }
    const flip = lower ? 'transform="translate(0 480) scale(1 -1)"' : "";
    const arch = `M-10 -10H1010V${r1(gumY(1000) + 4)}C760 ${r1(gumY(500) + 44)} 240 ${r1(gumY(500) + 44)} -10 ${r1(gumY(0) + 4)}Z`;
    const tongue = lower ? `<ellipse cx="500" cy="120" rx="300" ry="70" fill="#a8475b"/><path d="M500 70V160" stroke="#8a3a4b" stroke-width="8"/>` : "";
    return `<svg viewBox="0 0 1000 480" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g ${flip}>
      <path d="M-10 -10H1010V200H-10Z" fill="#1a0b10"/>
      ${tongue}
      <path d="${teeth}" fill="#efe9da"/>
      <path d="${arch}" fill="#1f5a63"/>
      <path d="${arch}" fill="none" stroke="#164249" stroke-width="10"/>
    </g></svg>`;
  }

  /* ---------- mounting and state ---------- */

  let root, svg, $c, cpos, labelEl, flickTimer;
  const q = s => root.querySelector(s);

  function mount(el) {
    root = el;
    root.insertAdjacentHTML("afterbegin", `
      <div class="scene">${SCENE}</div>
      <div class="ov vig"></div>
      <div class="ov shade"></div>
      <div class="hands"><div class="hand l">${hand()}</div><div class="hand r">${hand()}</div></div>
      <div class="jaws"><div class="jaw t">${jaw(false)}</div><div class="jaw b">${jaw(true)}</div></div>
      <div class="ov blackout"></div>
      <div class="ov flash"></div>
      <div class="snow" aria-hidden="true">${flakes()}</div>
      <p class="where" aria-hidden="true"></p>`);
    svg = q("svg.world");
    $c = q(".creature");
    cpos = q(".cpos");
    labelEl = q(".where");
    idleFlicker();
    parallax();
    eyeTracking();
  }

  // launch-week snow: each flake rides a full-height column, so it falls the whole scene at any size
  function flakes() {
    let h = "", seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const size = 2 + rnd() * 3.5, dur = 7 + rnd() * 8;
      h += `<i style="left:${(rnd() * 100).toFixed(1)}%;--s:${size.toFixed(1)}px;--d:${dur.toFixed(1)}s;--dl:-${(rnd() * dur).toFixed(1)}s;--x:${(rnd() * 40 - 20).toFixed(0)}px;--y:${(-100 + rnd() * 100).toFixed(0)}%;--o:${(0.45 + rnd() * 0.45).toFixed(2)}"></i>`;
    }
    return h;
  }
  function setWinter(on) { if (root && root.classList.contains("winter") !== !!on) root.classList.toggle("winter", !!on); }

  function idleFlicker() {
    clearTimeout(flickTimer);
    flickTimer = setTimeout(() => { flick(); idleFlicker(); }, 6000 + Math.random() * 9000);
  }
  function flick() {
    if (reduced()) return;
    const l = q(".lamp");
    l.classList.remove("flick"); void l.getBoundingClientRect(); l.classList.add("flick");
  }

  // Layers shift a few pixels with the pointer, so the beach has depth.
  function parallax() {
    if (!matchMedia("(pointer:fine)").matches) return;
    const layers = [[".far", 4], [".mid", 8], [".near", 14], [".front", 24]].map(([s, k]) => [q(".L" + s), k]);
    let raf = 0;
    root.addEventListener("pointermove", e => {
      if (reduced() || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const b = root.getBoundingClientRect(), dx = (e.clientX - b.left) / b.width - 0.5, dy = (e.clientY - b.top) / b.height - 0.5;
        layers.forEach(([g, k]) => { g.style.transform = `translate(${r1(-dx * k)}px,${r1(-dy * k * 0.5)}px)`; });
      });
    });
  }

  // Up close, its eye finds your cursor, or the box you're typing in.
  let target = null;
  function eyeTracking() {
    addEventListener("pointermove", e => { target = [e.clientX, e.clientY]; aim(); }, { passive: true });
    document.addEventListener("focusin", e => {
      if (e.target.matches("input")) { const b = e.target.getBoundingClientRect(); target = [b.left + b.width / 2, b.top + b.height / 2]; aim(); }
    });
  }
  function aim() {
    const pupils = root.querySelectorAll(".dark .pupil");
    if (!svg.classList.contains("s3") || !target || reduced()) { pupils.forEach(p => p.style.transform = ""); return; }
    const eye = root.querySelector(".dark .eye ellipse"), b = eye.getBoundingClientRect();
    const ex = b.left + b.width / 2, ey = b.top + b.height / 2, dx = target[0] - ex, dy = target[1] - ey, d = Math.hypot(dx, dy) || 1;
    pupils.forEach(p => p.style.transform = `translate(${r1((dx / d) * 4.5)}px,${r1((dy / d) * 4)}px)`);
  }

  function place(pos) {
    const s = SPOT[Math.min(pos, 3)];
    cpos.setAttribute("transform", `translate(${s.x} ${s.y}) scale(${s.s})`);
    if (pos === 1) $c.setAttribute("clip-path", "url(#wade)"); else $c.removeAttribute("clip-path");
  }

  // Static look of a stage. phase: live | won | lost.
  function show(pos, phase, opt = {}) {
    if (opt.instant) root.classList.add("instant");
    place(pos);
    svg.setAttribute("class", `world s${pos} ${phase}${svg.classList.contains("sulk") && phase === "won" ? " sulk" : ""}`);
    root.dataset.pos = pos;
    root.dataset.phase = phase;
    frame();
    if (opt.instant) { void root.offsetWidth; requestAnimationFrame(() => root.classList.remove("instant")); }
    aim();
  }

  function label(t) {
    if (labelEl.textContent === t) return;
    labelEl.textContent = t;
    labelEl.classList.remove("flash"); void labelEl.offsetWidth; labelEl.classList.add("flash");
  }

  function shake() {
    if (reduced()) return;
    root.classList.remove("shake"); void root.offsetWidth; root.classList.add("shake");
  }

  // Never a walk: black for a moment, the lamp stutters back, and it's closer.
  async function cut(fn) {
    if (reduced()) { fn(); return; }
    const f = q(".flash");
    f.classList.add("on");
    await wait(200);
    fn();
    f.classList.remove("on");
    flick();
    shake();
  }

  function creep(elapsed, total) {
    const g = q(".creep");
    g.style.animation = "none"; void g.getBoundingClientRect();
    g.style.animation = "";
    g.style.animationDuration = total + "ms";
    g.style.animationDelay = -Math.min(elapsed, total) + "ms";
  }

  // A wrong word is said out loud: sound ripples out from it, his ears prick up and he snaps round to face you.
  function hear(fromEl) {
    if (reduced()) return Promise.resolve();
    const b = fromEl.getBoundingClientRect();
    const r = document.createElement("div");
    r.className = "ripple"; r.innerHTML = "<i></i><i></i><i></i>";
    r.style.transform = `translate(${b.left + Math.min(b.width / 2, 90)}px,${b.top + b.height / 2}px)`;
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 1000);
    // a cartoon "!" over his head, the same size however far away he is (not when he's behind you, out of sight)
    const head = root.querySelector(".dark .hd"), h = head && head.getBoundingClientRect(), stage = root.getBoundingClientRect();
    if (h && h.width > 0 && h.bottom > stage.top && h.top < stage.bottom) {
      const x = document.createElement("div");
      x.className = "alert"; x.textContent = "!";
      x.style.transform = `translate(${h.left + h.width / 2}px,${Math.max(stage.top + 4, h.top - 6)}px)`;
      document.body.appendChild(x);
      setTimeout(() => x.remove(), 1100);
    }
    mood("hear", 1100);
    return new Promise(done => setTimeout(done, 560));
  }

  // The word lifts off the input and is swallowed.
  function feed(word, fromEl, pos) {
    return new Promise(done => {
      if (reduced()) return done();
      const from = fromEl.getBoundingClientRect();
      let tx, ty;
      if (pos < 4) {
        const m = root.querySelector(".dark .mouth path").getBoundingClientRect();
        tx = m.left + m.width / 2; ty = m.top + m.height / 2;
      } else {  // it's behind you: the word goes over your shoulder
        const b = root.getBoundingClientRect();
        tx = b.left + b.width / 2; ty = Math.min(innerHeight + 40, b.bottom + 60);
      }
      const w = document.createElement("span");
      w.className = "morsel"; w.textContent = word;
      document.body.appendChild(w);
      const wb = w.getBoundingClientRect();
      const x0 = from.left + 14, y0 = from.top + from.height / 2 - wb.height / 2;
      w.style.transform = `translate(${x0}px,${y0}px)`;
      void w.offsetWidth;
      w.classList.add("go");
      w.style.transform = `translate(${tx - wb.width * 0.05}px,${ty - wb.height * 0.05}px) scale(.1)`;
      setTimeout(() => { w.remove(); done(); }, 680);
    });
  }

  // The right word is a spell: its letters glow, then fly at him as sparkles.
  function spell(word, fromEl, pos) {
    if (reduced() || !word) return Promise.resolve();
    const from = fromEl.getBoundingClientRect();
    let tx, ty;
    if (pos < 4) {
      const b = root.querySelector(".dark .hd").getBoundingClientRect();
      tx = b.left + b.width / 2; ty = b.top + b.height * 0.45;
    } else {  // he's behind you: the sparkles go over your shoulder
      const b = root.getBoundingClientRect();
      tx = b.left + b.width / 2; ty = b.bottom - 30;
    }
    const box = document.createElement("div");
    box.className = "spell";
    box.style.transform = `translate(${from.left + 14}px,${from.top + from.height / 2}px)`;
    const letters = [...word].map((ch, i) => {
      const l = document.createElement("span");
      l.className = "sl"; l.textContent = ch;
      l.style.animationDelay = (i * 0.04).toFixed(2) + "s";
      box.appendChild(l); return l;
    });
    document.body.appendChild(box);
    return new Promise(done => {
      setTimeout(() => {
        letters.forEach((l, i) => {
          const r = l.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const jitter = (i - (letters.length - 1) / 2) * 12;
          [0, 70, 140].forEach((lag, k) => {        // a sparkle and its little trail
            const s = document.createElement("i");
            s.className = k ? "spark trail" : "spark";
            s.style.transform = `translate(${r1(cx)}px,${r1(cy)}px) scale(1)`;
            document.body.appendChild(s);
            void s.offsetWidth;
            setTimeout(() => {
              if (!k) l.classList.add("gone");
              s.classList.add("fly");
              s.style.transform = `translate(${r1(tx + jitter + (k ? (i % 2 ? 14 : -14) : 0))}px,${r1(ty + (i % 2 ? -8 : 8))}px) scale(.55) rotate(180deg)`;
            }, i * 55 + lag);
            setTimeout(() => s.remove(), i * 55 + lag + 700);
          });
        });
        setTimeout(() => {
          box.remove();
          burst(tx, ty);
          done();
        }, letters.length * 55 + 660);
      }, 420);   // the glow
    });
  }
  function burst(x, y) {
    for (let i = 0; i < 16; i++) {
      const s = document.createElement("i"), a = (i / 16) * Math.PI * 2, d = 50 + Math.random() * 40;
      s.className = "spark small";
      s.style.transform = `translate(${r1(x)}px,${r1(y)}px) scale(.6)`;
      document.body.appendChild(s);
      void s.offsetWidth;
      s.classList.add("pop");
      s.style.transform = `translate(${r1(x + Math.cos(a) * d)}px,${r1(y + Math.sin(a) * d)}px) scale(.2)`;
      setTimeout(() => s.remove(), 650);
    }
  }

  // Before the poof: it sulks.
  async function sulk() {
    if (reduced()) return;
    svg.classList.add("sulk");
    await wait(500);
  }

  // The right word: it poofs, and pops back into the sea with a splash.
  async function banish(pos) {
    const fx = q(".fx");
    let puffs = "";
    const at = pos < 4 ? [[SPOT[pos].x, SPOT[pos].y - 70 * SPOT[pos].s, SPOT[pos].s]] : [[150, 700, 1.6], [850, 700, 1.6]];
    at.forEach(([x, y, s]) => {
      const k = Math.max(s, 0.35);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, d = (24 + Math.random() * 20) * k;
        puffs += `<circle class="puff" cx="${r1(x + Math.cos(a) * d)}" cy="${r1(y + Math.sin(a) * d * 0.8)}" r="${r1((18 + Math.random() * 14) * k)}" style="animation-delay:${(Math.random() * 0.12).toFixed(2)}s"/>`;
      }
      puffs += `<circle class="puff" cx="${r1(x)}" cy="${r1(y)}" r="${r1(34 * k)}"/>`;
    });
    // the splash, out in the moon's path
    const sx = 650, sy = 452;
    let splash = `<ellipse class="ring" cx="${sx}" cy="${sy}" rx="30" ry="5"/><ellipse class="ring r2" cx="${sx}" cy="${sy}" rx="30" ry="5"/>`;
    for (let i = 0; i < 9; i++) {
      const dx = (i - 4) * 5.5, dy = -(24 + (4 - Math.abs(i - 4)) * 9);
      splash += `<circle class="drop" cx="${sx + (i - 4) * 2}" cy="${sy - 2}" r="${i % 2 ? 2.4 : 3}" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px"/>`;
    }
    fx.innerHTML = `<g fill="#e9efec">${puffs}</g><g class="splash" fill="none" stroke="#dfe8e4" stroke-width="2">${splash.replace(/class="drop"/g, 'class="drop" fill="#dfe8e4" stroke="none"')}</g>`;
    if (reduced()) { fx.innerHTML = ""; return; }
    root.classList.add("banishing");
    await wait(1700);
    root.classList.remove("banishing");
    fx.innerHTML = "";
  }

  // little moods, on the creature group so a stage change doesn't cancel them
  function mood(cls, ms) {
    if (reduced()) return;
    $c.classList.remove(cls); void $c.getBoundingClientRect(); $c.classList.add(cls);
    setTimeout(() => $c.classList.remove(cls), ms);
  }
  const wiggle = () => mood("wiggle", 700);                       // happy: it got closer
  const lick = () => setTimeout(() => mood("lick", 900), 650);    // that word was tasty

  // keyboard open: the scene is a thin strip, so keep its face in the middle of it
  let strip = false;
  function setStrip(on) { strip = on; frame(); }
  function frame() {
    const pos = +root.dataset.pos || 0, s = SPOT[Math.min(pos, 3)];
    const y = strip && pos < 4 && root.dataset.phase === "live" ? Math.round(s.y - s.s * 70 - 380) : 0;
    svg.setAttribute("viewBox", `0 ${y} 1000 760`);
  }

  // Quick and a little comic: chomp, bounce, done.
  async function devour() {
    if (reduced()) return;
    root.classList.remove("chomp"); void root.offsetWidth; root.classList.add("chomp");
    await wait(230);
    shake();
    await wait(300);
  }

  BY.scene = { mount, show, setWinter, cut, hear, feed, spell, creep, sulk, banish, wiggle, lick, setStrip, devour, label, flick, reduced };
})();
