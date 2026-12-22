# Famous Last Words

A daily guessing game with something hunting you. Five clues, one word that links them. Plain static site: HTML, CSS and JavaScript, no build step, no server, no accounts.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `css/style.css` | All styles and animations |
| `js/config.js` | **Every setting you're likely to change**: name, domain, launch date, clock length, analytics, feature switches |
| `api/_puzzles.json` | The puzzles, in launch order (edit this). Never served to browsers: `api/puzzle.js` sends one day at a time |
| `js/puzzles.js` | Generated from `puzzles.json` by `node tools/build-puzzles.mjs` |
| `js/daily.js` | Dates, puzzle numbers, answer matching |
| `js/store.js` | Progress and stats saved on the device |
| `js/scene.js` | The beach, the creature, its paws, the jaws, the banish poof and splash |
| `js/game.js` | Rules, clock, stages, result, sharing |
| `js/analytics.js` | Event hooks, off until a provider is set |
| `js/world-fed.js` | Placeholder for "What the world fed it" (phase 4) |
| `img/` | Glubbo icons, and the 1200×630 link previews: `og.png` (snowy winter version, live at launch) and `og-plain.png` (no snow) |
| `manifest.webmanifest` | Add-to-home-screen |

## Admin notes

- **Launch date.** `LAUNCH_DATE` in `js/config.js` is puzzle #1. Before it, a countdown shows instead of a puzzle.
- **Puzzles running out.** Puzzle number = days since launch + 1. After the last puzzle the game starts again from #1 and logs a warning in the browser console. With 30 puzzles that happens on day 31 (22 January 2027), so add more before then: append to `puzzles.json`, run `node tools/build-puzzles.mjs`.
- **Domain.** Change `DOMAIN` in `js/config.js`, then run `node tools/set-domain.mjs` so the link-preview tags in `index.html` match (WhatsApp, X and iMessage don't run JavaScript, so those tags have to be written into the HTML).
- **Shared links** end in `/s` (see `vercel.json`) so visits from shared results can be counted; the page then shows the plain address.
- **Analytics.** Off. `started` carries `first` (first ever game), `age` (nights since it), `gap` (nights since the last game) and `src` (`share` or `direct`); `share_visit` counts arrivals from shared results. Umami is the suggested choice: its free cloud tier records custom events. Set `provider: "umami"` and `umamiWebsiteId`. Vercel Web Analytics also works (`provider: "vercel"` after turning it on in the project), but as far as I know its custom events need a paid plan, so on the free plan you would get page views only. Events: started, won (stage, seconds, calm), lost, reveal, clock_step, close_guess, calm_on, share_click (method: native or copy, won), help_open. Every event also carries `zone`, the time-zone region. Country comes from the analytics service itself (Umami records it per visit), so the game never looks up where players are; filter by country in Umami to see US and European numbers separately.
- **Winter look.** `WINTER_FROM` and `WINTER_TO` in `js/config.js` (25 Dec 2026 to 6 Jan 2027). Snow, frost on the lamp and a snowy shore show on those dates by each player's own calendar and switch off by themselves.
- **Link image after the winter (7 January).** Chat apps fetch `img/og.png` once and keep it, so it can't change by date on its own. On 7 January, on GitHub, delete `img/og.png` and rename `img/og-plain.png` to `img/og.png` (open the file, the pencil icon, change the name, **Commit changes**). Links already shared may keep the snowy picture for a while.
- **Saved data.** One record per puzzle number under the `flw:v1` localStorage key. If the format ever changes, bump the key's version.

## Before launch

- Test the link preview once the site is live: paste the link into WhatsApp and iMessage (and opengraph.xyz) and check the image, title and description.
- Play it on a real iPhone SE or other small phone, a recent iPhone and an Android phone, with the keyboard open.

- `LAUNCH_DATE` is 2026-12-25. Before that day the page shows the beach and a countdown to puzzle #1, and saves nothing.
- Remove the `claude:search` meta tag and the `artifact-thumbnail` link from `index.html` (they only matter for the claude.ai preview).
- If the name changes again, `img/og.png` and `img/og-plain.png` have the title drawn into them and need redrawing.

## Testing locally

Serve the folder (`npx serve .`) and open `http://localhost:3000`. These URL options only work on localhost:

- `?now=2026-12-22T23:59:45` pretends the clock reads this local time (midnight rollover)
- `?step=5` uses a 5-second clock
- `?fresh` clears saved progress

## Deploying (about 15 minutes, all free)

1. **GitHub.** Sign in at github.com, choose **New repository**, name it `famous-last-words`, keep it Public or Private, and create it. On the empty repository page choose **uploading an existing file**, drag in everything inside this folder (index.html, css, js, img, tools, puzzles.json, manifest.webmanifest, README.md), and press **Commit changes**.
2. **Vercel.** Sign in at vercel.com with your GitHub account, choose **Add New → Project**, pick `famous-last-words` and press **Import**. Leave Framework as **Other**, no build command, output directory blank, and press **Deploy**. You get a working `*.vercel.app` link a minute later.
3. **Domain.** In the Vercel project open **Settings → Domains**, add `famouslastwords.io`, and copy the DNS records it shows into wherever you bought the domain. The link previews already point at `https://famouslastwords.io/`.
   - **Extra domains that redirect.** On the same page, add `playfamouslastwords.com`. Choose **Redirect to Another Domain**, pick `famouslastwords.io` and **308 Permanent**, then copy its DNS records into that domain's registrar. Players who type it land on the game, and shares always show `famouslastwords.io`.
4. **Analytics (optional).** Create a free Umami Cloud site for `famouslastwords.io`, copy its website ID into `ANALYTICS` in `js/config.js` with `provider: "umami"`, and commit the change on GitHub; Vercel redeploys by itself.

Every later change works the same way: edit the file on GitHub (or upload a new copy) and Vercel puts it live within a minute.

## Later

- **Archive (paid unlock).** Everything is keyed by puzzle number: `BY.puzzle(n)`, `BY.store.game(n)` and `BY.game.openDay(n)` already work for any `n`, so an archive is a list of past numbers that calls `openDay(n)`. `FEATURES.archive` is the switch.
- **What the world fed it.** See the notes at the top of `js/world-fed.js`. The game already calls `reportEaten()` when a game ends and `lastNight()` when one opens.
