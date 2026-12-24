// Sends one day's puzzle, never the whole list. The list lives in api/_puzzles.json, which is not a public file.
// GET /api/puzzle?date=YYYY-MM-DD  (the player's local date)
// A date is allowed up to the latest calendar date anywhere on Earth right now (UTC+14), so players in every
// time zone get their own day's puzzle and nobody can ask for one further ahead.
const PUZZLES = require("./_puzzles.json");
const LAUNCH = Date.UTC(2026, 11, 23);   // keep in step with LAUNCH_DATE in config.js
const DAY = 864e5;

module.exports = (req, res) => {
  const date = new URL(req.url, "http://x").searchParams.get("date") || "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const send = (status, body, cache) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", cache || "no-store");
    res.end(JSON.stringify(body));
  };
  if (!m) return send(400, { error: "date must be YYYY-MM-DD" });
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const latest = Math.floor((Date.now() + 14 * 3600e3) / DAY) * DAY;   // today's date at UTC+14
  if (d > latest && !process.env.FLW_DEV) return send(403, { error: "not yet" });
  const n = Math.round((d - LAUNCH) / DAY) + 1;
  if (n < 1) return send(200, { prelaunch: true }, "public, max-age=300");
  const p = PUZZLES[(n - 1) % PUZZLES.length];
  // browsers keep it 10 minutes; Vercel's edge keeps it a day (a new deploy clears it)
  send(200, { n, puzzle: { n, answers: p.answers, clues: p.clues, close: p.close, why: p.why, link: p.link } },
    "public, max-age=600, s-maxage=86400");
};
