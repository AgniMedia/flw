# Famous Last Words

A daily guessing game with something hunting you. Five clues, one word that links them. Live at famouslastwords.io.

Plain HTML, CSS and JavaScript with no build step, plus one small Vercel function that sends one puzzle a day. No accounts; progress is saved on each player's device.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page |
| `style.css` | All styles and animations |
| `config.js` | **Every setting you're likely to change**: name, domain, launch date, starting clues, analytics, feature switches |
| `api/_puzzles.json` | **The puzzles**, in launch order. Never sent to browsers whole |
| `api/puzzle.js` | The Vercel function at `/api/puzzle?date=YYYY-MM-DD`: sends that one day's puzzle, and refuses dates that haven't started anywhere yet |
| `daily.js` | Dates, puzzle numbers, loading today's puzzle, answer matching (including whole phrases such as DOORBELL for BELL) |
| `store.js` | Progress, stats and streaks saved on the device |
| `game.js` | Rules, stages, end screen, sharing |
| `scene.js` | The beach, Glubbo, the jaws, the banish poof and splash |
| `sound.js` | Sound effects and the soundtrack (waves and a drone that deepens with each step), made in the browser |
| `analytics.js` | Event hooks, off until a provider is set |
| `world-fed.js` | Placeholder for "What the world fed it" (later) |
| `build-puzzles.mjs` | Checks `api/_puzzles.json` for mistakes: `node build-puzzles.mjs` |
| `vercel.json` | Makes shared links (`famouslastwords.io/play`, and `/s` from launch night) open the game |
| `og-v2.png` | Link-preview image (`og.png` and `og-plain.png` are the old ones) |
| `icon*.png`, `icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `manifest.webmanifest` | Icons and add-to-home-screen |

## Admin notes

- **Adding puzzles.** Edit `api/_puzzles.json` on GitHub: copy the last puzzle, paste it at the end, change `n` to the next number and fill in `link` (`with` = goes with every clue, `have` = they all have it, `do` = they all do it, `kind` = all a kind of thing), `answers`, five `clues`, `close` (free near-misses) and five `why` lines. Commit; Vercel deploys in a minute. Puzzle number = days since 23 December 2026 + 1. With 31 puzzles the game starts again from #1 on 23 January 2027, so add more before then.
- **Late help.** After three steps (all five clues up) the word's length shows; after four, its first letter.
- **No clock.** He moves only on a wrong guess or a revealed clue. After `NUDGE_SECONDS` (`config.js`, now 45) without typing, a free "Stuck?" reminder shows.
- **Shared links** end in `/play` (launch-night cards used `/s`, which still works), so visits from shared results can be counted; the page then shows the plain address.
- **Challenge a friend.** The end screen's main button sends the result plus a link like `famouslastwords.io/play?by=Sam&c=7wgr`: puzzle #7, `w`on or `l`ost, then each step Glubbo took (`g` = a wrong word he ate, `r` = a revealed clue). The answer is never in it, and no database is needed. The friend plays that puzzle (any earlier night, or up to the next day for later time zones) and sees both results side by side at the end. Faster banish wins; then fewer wrong words; both eaten is a tie. An earlier night played only for a challenge is saved with `off: 1` and kept out of stats and streaks. The name is asked once (optional, 12 characters) and kept on the device. The Share button is unchanged.
- **Analytics.** Set `provider: "umami"` and `umamiWebsiteId` in `config.js`. Events: `started` (`n`, `src` = `share` or `direct`, `age` = nights since the first ever game, 0 = first game), `won` (`n`, `first`, `stage`), `lost` (`n`, `first`), `share_visit`, `share_click` (`method`), `challenge_click` (`method`), `challenge_visit`, `challenge_done` (`res` = `won`, `lost` or `tie`, from the friend's side), `reveal`, `help_open`. A visit from a challenge link has `src` = `challenge` on `started`. Umami counts each property as an event, so add them sparingly.
- **Link image.** `og-v2.png` works all year, so no change is needed on 7 January. For a new image use a new filename, so apps do not show their saved copy.
- **Saved data.** One record per puzzle number under the `flw:v1` localStorage key. If the format ever changes, bump the key's version.

## Testing locally

The game needs the puzzle function, so a plain static server won't do: run `npx vercel dev`. These URL options only work on localhost: `?now=2026-12-24T23:59:45` (pretend the clock reads this local time), `?nudge=5` (the "Stuck?" reminder after 5 seconds), `?fresh` (clear saved progress).
