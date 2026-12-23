# Famous Last Words

A daily guessing game with something hunting you. Five clues, one word that links them. Live at famouslastwords.io.

Plain HTML, CSS and JavaScript with no build step, plus one small Vercel function that sends one puzzle a day. No accounts; progress is saved on each player's device.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page |
| `style.css` | All styles and animations |
| `config.js` | **Every setting you're likely to change**: name, domain, launch date, clock length, analytics, feature switches |
| `api/_puzzles.json` | **The puzzles**, in launch order. Never sent to browsers whole |
| `api/puzzle.js` | The Vercel function at `/api/puzzle?date=YYYY-MM-DD`: sends that one day's puzzle, and refuses dates that haven't started anywhere yet |
| `daily.js` | Dates, puzzle numbers, loading today's puzzle, answer matching (including whole phrases such as DOORBELL for BELL) |
| `store.js` | Progress, stats and streaks saved on the device |
| `game.js` | Rules, clock (pauses while the player is away), stages, end screen, sharing |
| `scene.js` | The beach, Glubbo, the jaws, the banish poof and splash |
| `sound.js` | Sound effects and the soundtrack (waves and a drone that deepens with each step), made in the browser |
| `analytics.js` | Event hooks, off until a provider is set |
| `world-fed.js` | Placeholder for "What the world fed it" (later) |
| `build-puzzles.mjs` | Checks `api/_puzzles.json` for mistakes: `node build-puzzles.mjs` |
| `vercel.json` | Makes shared links (`famouslastwords.io/play`, and `/s` from launch night) open the game |
| `og.png`, `og-plain.png` | Link-preview images (snowy, and plain for after 6 January) |
| `icon*.png`, `icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `manifest.webmanifest` | Icons and add-to-home-screen |

## Admin notes

- **Adding puzzles.** Edit `api/_puzzles.json` on GitHub: copy the last puzzle, paste it at the end, change `n` to the next number and fill in `answers`, five `clues`, `close` (free near-misses) and five `why` lines. Commit; Vercel deploys in a minute. Puzzle number = days since 23 December 2026 + 1. With 30 puzzles the game starts again from #1 on 22 January 2027, so add more before then.
- **Clock length.** `STEP_SECONDS` in `config.js` (now 25).
- **Shared links** end in `/play` (launch-night cards used `/s`, which still works), so visits from shared results can be counted; the page then shows the plain address.
- **Analytics.** Set `provider: "umami"` and `umamiWebsiteId` in `config.js`. Events: `started` (with `first` = first ever game, `age` = nights since it, `gap` = nights since the last game, `src` = `share` or `direct`), `won`, `lost`, `share_visit`, `share_click`, `reveal`, `clock_step`, `close_guess`, `help_open`. Every event also carries `zone`, the time-zone region.
- **Link image after the winter (7 January).** Delete `og.png` and rename `og-plain.png` to `og.png`. Links already shared may keep the snowy picture for a while.
- **Saved data.** One record per puzzle number under the `flw:v1` localStorage key. If the format ever changes, bump the key's version.

## Testing locally

The game needs the puzzle function, so a plain static server won't do: run `npx vercel dev`. These URL options only work on localhost: `?now=2026-12-24T23:59:45` (pretend the clock reads this local time), `?step=5` (a 5-second clock), `?fresh` (clear saved progress).
