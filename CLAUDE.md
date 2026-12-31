# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository. `README.md` has the fuller architecture and data-file tour.

## Commands

### Frontend (Next.js)
```bash
npm ci           # Install exact dependencies from package-lock.json
npm run dev      # Start dev server at http://localhost:3000
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
npx tsc --noEmit # Type-check
```

### Python Data Pipeline
Scripts use paths relative to `pipeline/`, so always run them from there.
```bash
pip install -r requirements.txt
cd pipeline
python3 refresh_pipeline.py   # Full daily refresh (slow; rewrites many committed files)
python3 fetch_upcoming.py     # Lite hourly update, step 1: schedule + goalies
python3 fetch_odds.py         # step 2: market lines
python3 predict_games.py      # step 3: predictions_detailed.csv
python3 xg_model.py           # Retrain the shot (xG) model -> xg_model_xgb.pkl
python3 train_game_model.py   # Retrain the game model -> game_model.pkl + game_model_meta.json
python3 tools/backtest_model.py
```
One-off maintenance scripts (season archive, PBP backfill, historical rebuilds, team table regeneration) live in `pipeline/tools/`; see `pipeline/tools/README.md`.

## Architecture

### Overview
"pony xG" is an NHL analytics/predictions app with two layers:
1. **Python pipeline**: collects data, runs an XGBoost shot-quality (xG) model and a game-outcome model, writes predictions and stats as CSV/JSON files
2. **Next.js frontend**: reads those files (server-side via `fs`, client-side via `/data/...` fetches) and renders them

There is no database behind the site. Data flows: Python scripts → files in `public/data/` (canonical, served to the browser) plus legacy server copies in `data/` → Next.js → React components.

### Season handling
Never hardcode a season. `pipeline/season.py` (`SEASON_ID`, `season_file()`, `read_season_csv()`, `SEASON_GAMES`) and `lib/season.ts` (`SEASON_ID`, `seasonFile()`, `SEASON_GAMES`) are the single sources of truth; both roll over on July 1. 2026-27 is an 84-game season. Early in a season most current-season stats are empty or tiny samples: show "no games yet" or label prior-season values explicitly rather than presenting last season's numbers as current. Last season's files stay in `pipeline/` as the archive (`nhl_season_2025_2026_*`), and `pipeline/tools/archive_season.py` folds a finished season into `nhl_historical_*.csv`.

### Data Pipeline (`pipeline/`)
Runs via GitHub Actions (`.github/workflows/update_data.yml`), hourly 12:00-07:00 UTC (GitHub's cron often fires late; most runs are dispatched at :01), plus a lite run about 10 minutes before each start time (started by `odds_close.yml`). `refresh_pipeline.py --mode auto` picks the mode:
- **full** (scrape new games, re-score every shot with the xG model, team/goalie ratings, player impact, shifts/PBP enrichment, predictions, history, season simulation, playoff implications): once in the 12:00-14:59 UTC window, as a catch-up when the last full run is too old, and whenever finished games are waiting to be scraped (so overnight full runs are normal)
- **lite** otherwise (upcoming games/goalies, odds, predictions, implications)

The workflow commits the changed data files to `main`, which deploys to Vercel.

Every stage's result is in `public/data/manifest.json`. A failing stage, or model inputs that miss finished games, is flagged under `stale`; `freshness.yml` (daily) opens the issue "Stale data behind the picks" when a flag is older than 48 h, or at once for the player ratings and the win % engine.

Key pipeline scripts:
| Script | Purpose |
|--------|---------|
| `refresh_pipeline.py` | Orchestrates the full daily refresh |
| `scrape_games.py` | Scrapes NHL API boxscores and play-by-play into the season CSVs (team rows and shots); a full run reads the recent games again for the NHL's corrections |
| `xg_model.py` | XGBoost shot model (spatial bins + shot attributes), isotonic-calibrated |
| `team_ratings.py` | Team power ratings and goalie ratings |
| `ml_predict.py` / `train_game_model.py` | Logit game-outcome model (`game_model.pkl`): logged shadow and per-game fallback of the win % |
| `predict_games.py` | Builds `predictions_detailed.csv` (xG, win %, odds, EV); the model win % comes from the game simulator `bu/sim/` (rollback `PONYXG_WINPCT=logit`) |
| `fetch_upcoming.py` | Schedule and starting goalies |
| `fetch_odds.py` | Market lines |
| `fetch_dailyfaceoff.py` | Line combinations, starting goalies and news |
| `season_simulator.py` | Monte Carlo playoff odds (`season_projections.json`) |
| `build_playoff_archive.py` | Playoff page `/playoffs/<season>` (`public/data/playoffs/<year>/`: `summary.json` + one file per finished game). Runs by itself while a postseason is on, from the day before its first game; a full run also re-reads the games since `recheck_since()`. The menu links the newest year that has a `summary.json` (`next.config.ts`) |
| `generate_history.py` | Graded prediction history (`data/prediction_history.json`) |
| `fetch_skater_games.py` | Per-game skater logs incl. PP points, shot attempts (missed/blocked), EV/PP/SH TOI, penalties drawn/taken, game-winners, hits, blocks and faceoff wins (`nhl_season_*_skater_games.csv`, one game at a time from the boxscore, play-by-play and our stored shift chart; games since `season.recheck_since()` are read again). Older seasons live in `nhl_historical_skater_games.csv` (from 2022-23) for games vs an opponent |
| `skater_rates.py` | Descriptive per-season on-ice rates for the team skater cards (`public/data/skater_rates/<season>.json`: 5v5 xGF/xGA/60, xG%, rel, ixG/60 from pony xG stints; Pen/60 and TOI splits from skater_games). Current season from game 1, unlike the frozen `player_impact.json` |
| `fetch_props.py` | Bovada player props (SOG O/U, anytime goal, 1+/2+ points, assists, 1+ PPP) → `player_props.json`, per-day archive in `prop_lines/` |
| `milestones.py` | Players nearing milestones for `/players/milestones` (`public/data/milestones.json`): career round numbers, all-time and franchise list passes (`milestones_base.json.gz`: every NHL career by franchise through 2025-26 and the Hall of Fame, built once by `tools/build_milestones_base.py`; later seasons from the skater logs and the NHL club pages for goalies), streaks, season pace, pony xG ixG; projected game from pace on the club schedule. Full run, after the schedule and skater logs |
| `prop_model.py` / `prop_board.py` | Fair prop probabilities (backtest: `tools/backtest_props.py`), `public/data/props.json` for `/props` and `props_detail.json` (what the opened rows share: lineups, units, opponent ranks per window and position group, tonight's goalies' last 8 starts; fetched on first open) |
| `skater_log.py` | Every game of each listed skater since 2022-23 (`public/data/skater_log/<id>.json`: counts, attempts, ixG, TOI, day game, back-to-back) behind the opened row's filters and the board's Like tonight (`app/props/like-tonight/route.ts`, built from them at deploy); writes only the files that changed. Start times of the older seasons: `nhl_historical_starts.csv` |
| `line_units.py` | For each posted line, pair and power-play unit: which of the last 20 games it played together (from the shift charts) and how its shots and assists split |

### Security fixes
GitHub opens a PR for every security alert that has a fixed version (repository setting "Dependabot security updates"). `.github/workflows/security_fixes.yml` (08:30 and 15:30 UTC) tests each one on the current `main` (`ci.yml` with the fix on top, without the package audit and the weight budgets, plus the hourly data job on live sources) and merges it when everything passed, one per run; the rules are in `scripts/security_fixes.py` (a release has to be 3 days old, unless it closes a critical hole in something the site or pipeline uses). What stays open for a week (critical: two days) becomes the issue "Security fix needs a hand". Two ways to break it: a red `main` holds every fix up, so repair failing CI; and there is no `.github/dependabot.yml` on purpose, because its monthly version bumps sat unmerged, and GitHub pauses all Dependabot updates, fixes included, once one of its PRs is ignored for 90 days.

### Model files and tracking
Model artifacts are committed to git (they are small enough and the lite run needs them): `pipeline/xg_model_xgb.pkl` (shot model), `pipeline/game_model.pkl` + `game_model_meta.json` (game model). Retraining changes these binaries, so commit a retrain on its own with the validation numbers (log loss, Brier, calibration vs the previous model and vs the de-vigged market) in the message. Frozen pre-game predictions are archived per day in `public/data/SiteHistory/<date>.csv`; `data/prediction_history.json` is the graded record built from them.

### Frontend (`app/`, `components/`, `utils/`, `lib/`, `types/`)
- App Router; server components read files with `fs`, client components fetch `/data/*`
- `utils/data.ts`: loads and parses `predictions_detailed.csv`, `prediction_history.json`, etc.
- `utils/schedule.ts`: NHL schedule/standings helpers
- `lib/matchup/jersey-nights.json`: special-jersey nights (look -> team -> game dates). `crestOn()` swaps the crest on the home page's game cards on those dates; art in `public/logos/nights/`, sources in `public/logos/SOURCES.md`
- `types/simulation.ts`: standings and simulation-result types (the simulation itself runs in Python)
- `components/PredictionsViewer.tsx`: home page matchup list
- UI primitives in `components/ui/` follow shadcn (new-york style, zinc base color)

### Data Files
- `public/data/`: canonical outputs served to the browser (predictions, odds, gamestats, ratings, projections, SiteHistory, ...)
- `data/`: legacy server-side copies (`predictions_detailed.csv`, `gamestats.csv`, `prediction_history.json`, `nhl_teams.csv`, `odds.json`)
- `pipeline/`: pipeline-only state (season CSVs, historical training CSVs, models, intermediate JSON)
- `nhl_teams.csv` exists in `pipeline/`, `data/` and `public/data/` and the three copies must be identical

### Path Alias
TypeScript uses `@/*` to map to the repo root (configured in `tsconfig.json`).

### Styling
Tailwind CSS with the "Neon Arcade" tokens in `app/globals.css` (palette: cyan brand/active, green positive/confirmed, magenta model, amber situational, red negative; glow only on live data). Font via `next/font`: IBM Plex Sans Condensed for everything (`font-display` and `font-mono` are aliases), tabular figures on body so number columns align. Primitives and their APIs are shown on `/ui-kit`. Copy is minimal: page headings are the page name only, labels are 1-2 uppercase mono words, explanations live on `/methodology`.

What a heading opens goes in `components/ui/fold.tsx`: the heading stays under the finger and only what is below it moves. Bars pinned under the app bar sit at `top: var(--appbar-end)`, which adds the iPhone's safe area; `--appbar-h` alone puts them behind the header in the installed app.

## Data sources

Working, free sources: NHL `api-web.nhle.com` (schedule, boxscores, PBP, gamecenter right-rail with the official power-play counts, `club-stats/{TRI}/{season}/2`, `player/{id}/landing`, standings, rosters, and DraftKings odds via `partner-game` and `schedule/{date}`), NHL `api.nhle.com/stats/rest` for one game at a time only (`shiftcharts?cayenneExp=gameId=`), MoneyPuck (player data; credit required), DailyFaceoff (lines, goalies, news; needs a browser UA), ESPN site API (scoreboard, injuries, probables; use a plain non-browser UA).

Not viable, do not build on them:
- **Natural Stat Trick**: Cloudflare challenge (403 "Just a moment...") on every headless request.
- **DraftKings direct API**: Akamai 403. Get DraftKings prices through the NHL `partner-game` / `schedule` feeds instead.
- **The Odds API, hourly**: needs a key and the free tier is 500 credits/month, far below ~720 hourly calls. At most one closing-line snapshot per game day.
- **PuckPedia**: 403 for scripted requests. `fetch_contracts.py` still targets it, so `contracts.json` is sparse; replace it with the per-player `cap` object in the DailyFaceoff line-combination pages the pipeline already downloads, backfilled from CapWages.
- **Nitter / X scraping**: all public nitter instances are dead.
- **NHL transactions/injuries endpoint**: does not exist (`/v1/transactions/now` is 404); use ESPN injuries.
- **NHL stats reports by season** (`api.nhle.com/stats/rest/en/{skater,goalie,team}/...` with `seasonId=`, and the season game list): closed in December 2026, every query answers 400. Build season totals from our own game log or the `api-web` pages above.
- NHL `.../now` endpoints (`club-stats/{team}/now`, `player/{id}/game-log/now`, `edge/*/now`) keep returning the previous season around opening night; always pass an explicit season id.

## Owner's bet tracker
Private to the site owner: each game card on the home page lists their bets on it by player (a dot per thing a leg needs, with ✓ or ✕ inside the one that settles it; a tap opens the rest of the slips), and a "My bets" card under the games shows every slip of the day. When the owner sends a screenshot of a bet slip, read it, write it as a slip file outside the repo (every leg kind is in the header of `scripts/bets.ts`), run `npx tsx scripts/bets.ts check <file>`, then `add <file>`; it shows on the site within about two minutes, with no deploy. The repo is public: never commit slips.
- Storage: private Vercel Blob files (store `pony-bets`, `lib/bets/store.ts`), shared by production and local runs. The script needs `BLOB_READ_WRITE_TOKEN` in `.env.local` (`vercel link --project axiom`, then `vercel env pull .env.local`; both add a line to `.gitignore`, don't commit it).
- Login: `/me` (linked from the phone's More sheet, since the home-screen app has no address bar), one PIN (`OWNER_PASSCODE`, 4+ characters, set in Vercel by the owner; a new value needs a deploy), signed HttpOnly cookie (`lib/bets/auth.ts`). Five wrong PINs in a row lock new logins for 15 minutes, doubling up to a day (`lib/bets/attempts.ts`); `scripts/bets.ts unlock` lifts it. Devices already logged in are not affected.
- Live: `/api/bets?date=` grades each leg (`lib/bets/grade.ts`) from the NHL boxscore, plus the play-by-play for what the boxscore lacks: periods, goal order, power play, attempts, faceoffs (`lib/bets/facts.ts`). `hooks/useBets.ts` polls it every 15s during games; visitors who are not logged in never call it.
- Order (`lib/bets/order.ts`): on a game, a player is one entry however many slips he is on, with overs on one stat stacked (`2+ 3+ SOG`), the player the most slips ride on first, and legs on lost slips muted at the bottom. Slips go by a rough live chance to cash (`chance`, for ordering only, never shown); a slip's legs go by puck drop. The order is set when the bets load and holds while the page is read (`hooks/useBets.ts`; the game cards do the same in `hooks/useLiveScores.ts`): only a slip that comes or goes, another day, or 30 minutes away sets it again.
- Marks (`components/bets/legs.tsx`): a cyan ring is a game that is on, a gray one has not started. A team bet in a slip has its score beside the dot (`DET 1–2 BUF`, of the period for a period bet), never "Tied" or "Up 1"; on a game card the score is already above. A dot or score that changes flashes a few times once it is on screen, in red when the scorers take the stat back, and then settles; nothing else moves by itself.
- One leg type, `count`, covers most of the board (props, combos, moneylines, spreads, totals, by game or period); the rest are goal order, races, yes/no events, either-or, and `manual` for what the NHL feeds cannot settle (futures, other sports): `scripts/bets.ts settle <id> <leg> won|lost|push|void`.

## Environment Variables
The bet tracker needs `BLOB_READ_WRITE_TOKEN` (added by Vercel) and `OWNER_PASSCODE`. Otherwise only the optional Supabase sync (`scripts/snapshot_predictions.py`, `scripts/sync_history_to_supabase.py`) needs credentials:
```
DB_HOST, DB_USER, DB_PASSWORD (required), DB_NAME, DB_PORT (optional)
```
Set them as GitHub Actions secrets for CI or in an untracked `.env` locally. Never commit credentials, `.env` files or local databases (`*.db` is gitignored).
