/*
  Famous Last Words: every setting you are likely to change lives here.
  After changing SITE_NAME, SHORT_NAME, DESCRIPTION or DOMAIN, run `node tools/set-domain.mjs` once,
  so the tags in index.html and the manifest match (link previews can't read JavaScript).
*/
window.BY_CONFIG = {
  SITE_NAME: "Famous Last Words",   // page title and header
  SHORT_NAME: "Last Words",         // where space is tight (home-screen icon)
  SHARE_NAME: "Famous Last Words",  // first line of the share text
  DOMAIN: "famouslastwords.io",     // last line of the share text, and the link-preview URLs
                                    // (playfamouslastwords.com redirects here in Vercel; see README)
  CREATURE: "Glubbo",               // the mascot's name
  TAGLINE: "Guess the word before Glubbo eats you.",
  DESCRIPTION: "A daily word game. Five clues, one word that links them. Every wrong word, he hears.",
  LAUNCH_DATE: "2026-12-23",        // local date of puzzle #1 (YYYY-MM-DD); before it, a countdown shows
  START_CLUES: 2,                   // clues showing at the start; each step adds one, up to five
  NUDGE_SECONDS: 45,                // no clock: after this long without typing, a free "Stuck?" reminder shows
  STORAGE_KEY: "flw:v1",            // bump the version if the saved format ever changes

  // Analytics stays off (no script loaded, nothing sent) until provider is set.
  // provider: "umami" needs umamiWebsiteId (and umamiSrc if self-hosted).
  // provider: "vercel" loads /_vercel/insights/script.js, which works once Web Analytics is on in Vercel.
  ANALYTICS: {
    provider: "umami",
    umamiWebsiteId: "eafebfca-9bcb-46e7-8d55-157f93657c92",
    umamiSrc: "https://cloud.umami.is/script.js"
  },

  // Launch-week winter look (snow, frosty lamp, snowy shore), by the player's local date, inclusive.
  WINTER_FROM: "2026-12-23",
  WINTER_TO: "2027-01-06",

  // Later features. Leave false until they are built and switched on.
  FEATURES: {
    archive: false,   // past puzzles (planned as a paid unlock)
    worldFed: false   // "What the world fed it": needs a small database, see js/world-fed.js
  }
};
