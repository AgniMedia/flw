/*
  Analytics hooks. Off until BY_CONFIG.ANALYTICS.provider is set: no script loads and nothing is sent.
  Events (brief section 11):
    started, won {stage, seconds, calm}, lost {calm}, reveal, clock_step, close_guess,
    calm_on, share_click {method: "native" | "copy", won}, help_open. Every event also carries zone (time-zone region).
    Country: Umami and Vercel both record it for every visit from their own lookup, and events
    can be filtered by it, so the game never looks up players' locations itself.
*/
(function () {
  const A = window.BY_CONFIG.ANALYTICS || {};
  const queue = [];

  if (A.provider === "umami" && A.umamiWebsiteId) {
    const s = document.createElement("script");
    s.defer = true; s.src = A.umamiSrc; s.dataset.websiteId = A.umamiWebsiteId;
    s.dataset.autoTrack = "true";
    s.onload = flush;
    document.head.appendChild(s);
  } else if (A.provider === "vercel") {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    const s = document.createElement("script");
    s.defer = true; s.src = "/_vercel/insights/script.js";
    document.head.appendChild(s);
  }

  function send(name, data) {
    if (A.provider === "umami" && window.umami) window.umami.track(name, data);
    else if (A.provider === "vercel" && window.va) window.va("event", { name, data });
    else return false;
    return true;
  }
  function flush() { while (queue.length) send(...queue.shift()); }

  // Country comes from the analytics service's own lookup of each visit; nothing extra is sent for it.
  // zone adds the player's time-zone region ("America", "Europe"...) from the browser, with no network call.
  let zone = "";
  try { zone = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").split("/")[0]; } catch (e) { /* older browsers */ }

  function track(name, data) {
    if (!A.provider) return;
    data = Object.assign({ zone }, data);
    if (!send(name, data)) queue.push([name, data]);
  }

  window.BY = Object.assign(window.BY || {}, { track });
})();
