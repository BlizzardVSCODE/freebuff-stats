# Srijan's Freebuff ledger

A calm, public, single-page ledger of Srijan's Freebuff and GitHub activity (`@BlizzardVSCODE`). It is plain HTML, CSS and JavaScript with no framework and no build step.

Based on [sarang-cmd/freebuff-stats](https://github.com/sarang-cmd/freebuff-stats). The concept is the same. The design, the data and the words are Srijan's own.

Live site: https://blizzardvscode.github.io/freebuff-stats/

## What is on the page

- **At a glance**: public repositories, commits by Srijan, releases, pull requests, and Freebuff chats (Not yet).
- **Projects and commits**: commits by Srijan per public repository, with a note for Freebuff projects.
- **Activity by day**: a day grid for the last 26 weeks plus current and longest streaks.
- **Repositories**: details for every public repository, with commits, releases, pull requests, issues, stars and links.
- **Watchers and alerts**: ready for Freebuff Desktop numbers, says Not yet with the source until then.
- **Artifacts and recaps**: ready for Freebuff document and recap counts, says Not yet with the source until then.
- **Tokens and burn**, **Tokenmaxxing**: tokens, saved cost, peak day, streaks and the last 7 days come from Srijan's Freebuff Usage page. Burn, per-day token history and the per-chat peak say Not yet with the source until then.
- **Standing rules**: Srijan's working rules, wired into the page.
- **How this page updates**: the data path and the colophon.

## Files

- `index.html`: page structure and a matching inline snapshot for direct file opens.
- `styles.css`: warm neutral light and dark themes, responsive layout, quiet motion.
- `app.js`: loads data, renders counts, the day grid, repository cards and the rules, and runs the sidebar, theme switch and scroll spy.
- `tokens.js`: renders the tokens, burn and tokenmaxxing chapters.
- `data.json`: the canonical data source.
- `scripts/refresh.mjs`: rebuilds the GitHub fields in `data.json` from the GitHub API and updates the inline snapshot in `index.html`.
- `.github/workflows/refresh.yml`: runs the refresh script on each push to `main` and once a day.

## View locally

Serve the folder over HTTP:

```sh
python3 -m http.server 3000
```

Then open `http://localhost:3000/`. You can also open `index.html` directly from disk. Browsers block `fetch()` for local files, so in that case the page reads the inline snapshot inside `index.html`.

## Update the GitHub numbers

The Refresh data workflow does this for you. On each push to `main` and once a day at 06:15 UTC it:

1. Counts public repositories, commits authored by `BlizzardVSCODE`, releases, pull requests and issues from the GitHub API.
2. Builds `activityByDay` and the streaks from the commit dates.
3. Writes `data.json` and the matching `<script id="data-fallback">` block in `index.html`.
4. Commits both files with the message `Refresh data from GitHub`.

The workflow commit only touches `data.json` and `index.html`, which are ignored by the push trigger, so it does not loop.

If the workflow is disabled on the fork, open the Actions tab, enable workflows, then run **Refresh data** with **Run workflow**. You can also run it by hand:

```sh
node scripts/refresh.mjs
# optional: raise the rate limit or count another account
GITHUB_TOKEN=... GITHUB_USER=BlizzardVSCODE node scripts/refresh.mjs
```

The script keeps every Freebuff field exactly as it is.

## Add your Freebuff numbers

The GitHub fields are real and refresh on their own. Freebuff Desktop data lives on Srijan's PC, so it is not read from here. Paste it into `data.json`, commit, and the page fills in. The refresh script does not overwrite these fields.

- **Chats and projects**: set `glance` item `chats` to a number and replace `projects` with `{ "name": "...", "commits": N }` rows from your Freebuff Desktop local-projects folder (`C:\Users\blizz\.config\freebuff-desktop\local-projects`). The chart label says commits, so keep Freebuff projects as a separate list if you add them, or edit the label in `index.html`.
- **Watchers**: `watchers.total` and `watchers.items` as `{ "name": "...", "count": N }`.
- **Alerts**: `alerts.sources` as `{ "name": "...", "count": N }`.
- **Artifacts**: `artifacts.documents`, `artifacts.dailyRecapCards` and `artifacts.recapsByDay` as `{ "date": "YYYY-MM-DD", "count": N }`.
- **Tokens**: from Freebuff Usage settings (`freebuff.com/?settings=usage`) or the CLI `/usage` and `/stats`: `tokens.total`, `tokens.input`, `tokens.output`, `tokens.costUsd`, `tokens.savedUsd`, `tokens.peakDay` (`{ "date": "...", "tokens": N }`), `tokens.byDay` (`{ "date": "...", "tokens": N }`), `tokens.recent`, and optionally `tokens.mostInChat` only from a measured per-chat figure. Filled from the Usage page on 30 December 2026: lifetime 177.7M tokens, saved $121, peak day 26 December 2026 with 89.6M tokens, current streak 1 day, longest streak 2 days, last 7 days 1,217 messages with 176.2M tokens (174.8M input, 168.4M read from cache, 1.3M output). Still open: `tokens.byDay`, lifetime input and output, `tokens.costUsd` and `tokens.mostInChat`.
- **Burn**: from Freebuff Usage or `GET /api/v1/freebuff/session`, in freebucks: `burned.today` (`{ "used": N, "limit": N, "remaining": N }`), `burned.byDay` (`{ "date": "...", "used": N, "limit": N }`), `burned.peak`.
- **Tokenmaxxing**: `tokenmaxxing.mostInChat`, `tokenmaxxing.closestToLimit`, `tokenmaxxing.daysAtLimit`. The page derives peaks from `tokens` and `burned` when those are empty.

Every empty field shows `Not yet` and names its source. No number is estimated.

## Design

- Warm neutral dark and light themes: dark uses `#171614` background, `#1C1B19` surface, `#E5E1D9` text, `#9C978E` muted and `#C0915F` accent. Light uses `#EFEDE8`, `#F8F7F4`, `#1F1E1B`, `#5F5C56` and `#90542B`.
- System Windows type: Segoe UI Variable with Segoe UI and system fallbacks, and Cascadia Mono for numbers.
- A fixed sidebar with section links on desktop, a slide-over menu on small screens, a theme switch, soft cards and hairline borders.
- Motion is short and quiet. Every animation respects `prefers-reduced-motion`.

## Publish

The site publishes from the `main` branch, repository root, with GitHub Pages. There is no build output.
