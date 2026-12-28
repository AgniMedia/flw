/*
  Analytics hooks. Off until BY_CONFIG.ANALYTICS.provider is set: no script loads and nothing is sent.
  Umami counts every event AND every property towards the monthly limit, so keep both few.
  Events: started {n, src, age}, won {n, first, stage}, lost {n, first}, reveal,
    share_click {method}, share_visit, help_open,
    challenge_click {method}, challenge_visit, challenge_done {res}.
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

  function track(name, data) {
    if (!A.provider) return;
    if (!send(name, data)) queue.push([name, data]);
  }

  window.BY = Object.assign(window.BY || {}, { track });
})();
