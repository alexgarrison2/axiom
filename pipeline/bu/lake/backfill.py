"""Lake backfill CLI (DESIGN §2.2, M0b).  Run from ``pipeline/``:

    python -m bu.lake.backfill --seasons 2010-2026 --rps 2          # full backfill (resumable)
    python -m bu.lake.backfill --seasons 2010-2026 --estimate        # plan + time/disk estimate only
    python -m bu.lake.backfill --seasons 2010,2015,2019,2023,2026 --sample 4   # validation sample
    python -m bu.lake.backfill --seasons 2026 --rps 2                # incremental current season

``--seasons`` takes season *start* years (2010 = 2010-11).  Phases:

  0. game lists       api-web /v1/schedule/{date}, week by week (finished weeks stay in the
                      lake; always refreshed for the current season, and the run stops with
                      exit 1 when that fails: an old list would freeze the season silently)
  1. per game         pbp, boxscore, right-rail (api-web) ∥ shift charts (api.nhle.com);
                      final games of the requested types only; priority window first
  2. team rosters     api-web /v1/roster/{team}/{season}  (crosswalk + bio)
  3. build            per-season parquet (bu.lake.build)
  4. DQ gate          bu.lake.dq -> data/lake/dq/dq_report_latest.json

Every host is limited to ``--rps`` request starts per second (D5: <= 2).  Ctrl-C
is safe; re-run the same command to resume.  A throughput estimate (achieved
rps, latency, bytes) and the projected time/disk for the remaining backfill are
printed at the end and written to data/lake/dq/throughput_latest.json.
"""
from __future__ import annotations

import argparse
import gzip
import json
import os
import sys
import time
from collections import defaultdict
from datetime import date

from .build import build_season, sample_games, schedule_games
from .fetch import Fetcher, Task, compact_manifest, read_raw
from .paths import PIPELINE_DIR, Lake
from .sources import DEFAULT_ENDPOINTS, ENDPOINTS, FINAL_STATES, GAME_ENDPOINTS, season_id

# Mean gzip bytes per payload measured on the 2026-10-01 validation sample; used
# for disk projections before the run has its own numbers.
DEFAULT_GZ_BYTES = {"pbp": 14_000, "boxscore": 4_000, "rightrail": 3_000, "shifts": 17_000, "roster": 3_500}
DEFAULT_LATENCY = {"api-web.nhle.com": 0.25, "api.nhle.com": 0.15}
MAX_RPS = 2.0   # DECISIONS D5: polite backfill, <= 2 request starts per second per host


def current_start_year() -> int:
    from season import START_YEAR
    return int(START_YEAR)


def parse_seasons(spec: str) -> list[int]:
    out: set[int] = set()
    for part in str(spec).split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            a, b = int(a[:4]), int(b[:4])
            out.update(range(min(a, b), max(a, b) + 1))
        else:
            out.add(int(part[:4]))
    cur = current_start_year()
    bad = [s for s in out if s < 2010 or s > cur]
    if bad:
        raise SystemExit(f"--seasons out of range (2010..{cur}): {sorted(bad)}")
    return sorted(out)


def priority_order(start_years, priority_from: int) -> list[int]:
    """Priority window (>= priority_from) newest first, then older seasons newest first."""
    hi = sorted((s for s in start_years if s >= priority_from), reverse=True)
    lo = sorted((s for s in start_years if s < priority_from), reverse=True)
    return hi + lo


def _week_games(week: dict) -> list[dict]:
    return [dict(g, gameDate=d.get("date")) for d in week.get("gameWeek") or [] for g in d.get("games") or []]


def refresh_game_list(lake: Lake, fetcher: Fetcher, season: str, today: date | None = None) -> str:
    """Write raw/schedule/<season> (the games ``build.schedule_games`` reads) from the weekly
    schedule, up to ``today``.  A week whose games are all final is read from the lake, any other
    is fetched again.  Returns "ok", or "error" when a week could not be fetched: the stored
    list is then left as it was, and is not the season's current list."""
    today = today or date.today()
    rows: dict[int, dict] = {}
    day = f"{season[:4]}-09-01"
    while day and day <= today.isoformat():
        path = lake.raw_path("week", season, day)
        if not (os.path.exists(path) and all(g.get("gameState") in FINAL_STATES for g in _week_games(read_raw(path)))):
            if fetcher.fetch_one(Task("week", season, day), force=True) != "ok":
                return "error"
        week = read_raw(path)
        games = _week_games(week)
        for g in games:
            if str(g.get("season")) == season:
                rows[int(g["id"])] = {
                    "id": int(g["id"]), "season": int(season), "gameType": g.get("gameType"), "gameDate": g["gameDate"],
                    "gameStateId": 7 if g.get("gameState") in FINAL_STATES else 1,
                    "homeTeamId": g["homeTeam"]["id"], "visitingTeamId": g["awayTeam"]["id"]}
        if any(str(g.get("season")) > season for g in games):
            break
        nxt = week.get("nextStartDate")
        day = nxt if nxt and nxt > day else None
    if not rows:
        return "error"
    path = lake.raw_path("schedule", season, season)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with gzip.open(path + ".tmp", "wt") as f:
        json.dump({"data": [rows[k] for k in sorted(rows)]}, f)
    os.replace(path + ".tmp", path)
    return "ok"


def stored_shift_charts(lake: Lake, season: str, game_ids, csv_path: str | None = None) -> int:
    """raw/shifts_alt/<season>/<game>: the pipeline's own shift chart, in the shape of the REST feed,
    for each game that feed serves empty (every game of 2026-12-02..17).  ``fetch_shifts.py`` keeps
    the season's charts in the shifts CSV and falls back to the official HTML time-on-ice reports.
    Only complete charts with every player id are taken.  Returns how many were written."""
    from season import season_file
    csv_path = csv_path or os.path.join(PIPELINE_DIR, season_file("shifts", int(season[:4])))
    need = [int(g) for g in game_ids if not os.path.exists(lake.raw_path("shifts", season, g))
            and not os.path.exists(lake.raw_path("shifts_alt", season, g))]
    if not need or not os.path.exists(csv_path):
        return 0
    import pandas as pd
    from fetch_shifts import coverage_by_game, is_complete
    df = pd.read_csv(csv_path)
    df = df[df["game_id"].isin(need)]
    cover = coverage_by_game(df) if len(df) else {}
    clock = lambda s: f"{int(s) // 60:02d}:{int(s) % 60:02d}"   # noqa: E731
    n = 0
    for gid, g in df.groupby("game_id"):
        if g["player_id"].isna().any() or not is_complete(cover.get(int(gid), 0.0)):
            continue
        path = lake.raw_path("shifts_alt", season, int(gid))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with gzip.open(path + ".tmp", "wt") as f:
            json.dump({"data": [{"typeCode": 517, "playerId": int(r.player_id), "teamId": int(r.team_id),
                                 "period": int(r.period), "startTime": clock(r.start_seconds),
                                 "endTime": clock(r.end_seconds)} for r in g.itertuples(index=False)]}, f)
        os.replace(path + ".tmp", path)
        n += 1
    return n


def season_teams(lake: Lake, season: str, game_ids) -> list[str]:
    """Team abbreviations of ``season`` from the raw PBP/boxscore payloads."""
    want_ids, abbrevs = set(), {}
    sched = schedule_games(lake, season)
    if len(sched):
        want_ids = set(sched["home_team_id"]) | set(sched["away_team_id"])
    for gid in game_ids:
        for ep in ("pbp", "boxscore"):
            p = lake.raw_path(ep, season, gid)
            if os.path.exists(p):
                d = read_raw(p)
                for side in ("homeTeam", "awayTeam"):
                    t = d.get(side) or {}
                    if t.get("id") is not None and t.get("abbrev"):
                        abbrevs[t["id"]] = t["abbrev"]
                break
        if want_ids and want_ids <= set(abbrevs):
            break
    return sorted(set(abbrevs.values()))


def estimate(lake: Lake, fetcher: Fetcher, plan: dict[str, list[int]], endpoints, rps: float,
             workers: int, observed: dict | None = None) -> dict:
    """Remaining requests, hours and disk per host for ``plan`` (season -> game ids)."""
    remaining = defaultdict(int)
    per_ep = defaultdict(int)
    for season, gids in plan.items():
        for ep in endpoints:
            if ep == "roster":
                sched = schedule_games(lake, season)
                n_team = len(set(sched["home_team_id"]) | set(sched["away_team_id"])) if len(sched) else 32
                d = os.path.join(lake.raw_dir, "roster", season)
                have = len([f for f in os.listdir(d) if f.endswith(".json.gz")]) if os.path.isdir(d) else 0
                n = max(0, n_team - have) if gids else 0
            else:
                n = len(fetcher.pending([Task(ep, season, str(g)) for g in gids]))
            host = ENDPOINTS[ep].host()
            remaining[host] += n
            per_ep[ep] += n
    hosts = {}
    for host, n in remaining.items():
        lat = DEFAULT_LATENCY.get(host, 0.25)
        obs = (observed or {}).get(host) or {}
        if obs.get("mean_latency_s"):
            lat = obs["mean_latency_s"]
        eff = min(rps, workers / max(lat, 1e-3))
        hosts[host] = {"requests": n, "hours_at_rps": round(n / rps / 3600, 2),
                       "effective_rps": round(eff, 2), "hours_effective": round(n / eff / 3600, 2)}
    gz = dict(DEFAULT_GZ_BYTES)
    for obs in (observed or {}).values():
        for ep, v in (obs.get("by_endpoint") or {}).items():
            if v.get("n"):
                gz[ep] = v["bytes_gz"] / v["n"]
    disk = sum(per_ep[ep] * gz.get(ep, 5_000) for ep in per_ep)
    crit = max((h["hours_effective"] for h in hosts.values()), default=0.0)
    return {"rps": rps, "workers_per_host": workers, "hosts": hosts, "requests_by_endpoint": dict(per_ep),
            "critical_path_hours": crit, "projected_raw_gb": round(disk / 1e9, 2),
            "projected_parquet_gb": round(disk / 1e9 * 0.35, 2)}


def print_estimate(est: dict, title: str, log=print):
    log(f"\n== {title} ==")
    for host, h in est["hosts"].items():
        log(f"  {host:<20} {h['requests']:>7,} requests | {h['hours_at_rps']:>6.2f} h at {est['rps']} rps | "
            f"{h['hours_effective']:>6.2f} h at the effective {h['effective_rps']} rps")
    log(f"  by endpoint: {est['requests_by_endpoint']}")
    log(f"  critical path ≈ {est['critical_path_hours']:.2f} h (hosts run in parallel); "
        f"raw ≈ {est['projected_raw_gb']} GB gz, parquet ≈ {est['projected_parquet_gb']} GB")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m bu.lake.backfill", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--seasons", default=None, help="Start years, e.g. 2010-2026 or 2010,2015 (default: current)")
    ap.add_argument("--rps", type=float, default=2.0, help="Max request starts per second per host (capped at 2, D5)")
    ap.add_argument("--workers-per-host", type=int, default=2)
    ap.add_argument("--game-types", default="2,3", help="NHL game types (02 regular, 03 playoffs)")
    ap.add_argument("--endpoints", default=",".join(DEFAULT_ENDPOINTS))
    ap.add_argument("--sample", type=int, default=0, help="Only N evenly spaced games per season")
    ap.add_argument("--games", default="", help="Explicit game ids (comma-separated)")
    ap.add_argument("--priority-from", type=int, default=2018, help="Fetch seasons >= this first")
    ap.add_argument("--estimate", action="store_true", help="Print the plan and time/disk estimate, then stop")
    ap.add_argument("--no-build", action="store_true")
    ap.add_argument("--build-only", action="store_true", help="Skip fetching; rebuild parquet + DQ")
    ap.add_argument("--no-dq", action="store_true")
    ap.add_argument("--strict-dq", action="store_true", help="Exit 2 when the DQ gate fails")
    ap.add_argument("--jobs", type=int, default=max(1, min(8, (os.cpu_count() or 2) - 1)))
    ap.add_argument("--retry-failed", action="store_true", help="Also retry 404s from closed seasons")
    ap.add_argument("--max-requests", type=int, default=None, help="Stop after N HTTP requests")
    ap.add_argument("--lake-dir", default=None, help="Lake root (default data/lake or $PONYXG_LAKE_DIR)")
    args = ap.parse_args(argv)

    if args.rps > MAX_RPS:
        print(f"[WARN] --rps {args.rps} exceeds the approved polite rate (D5: <= {MAX_RPS:g} per host); "
              f"using {MAX_RPS:g}")
        args.rps = MAX_RPS
    if args.rps <= 0:
        raise SystemExit("--rps must be > 0")
    lake = Lake(args.lake_dir)
    cur = current_start_year()
    years = parse_seasons(args.seasons) if args.seasons else [cur]
    gtypes = tuple(int(x) for x in args.game_types.split(",") if x.strip())
    endpoints = [e.strip() for e in args.endpoints.split(",") if e.strip()]
    unknown = [e for e in endpoints if e not in DEFAULT_ENDPOINTS]
    if unknown:
        raise SystemExit(f"unknown endpoints: {unknown}")
    explicit = {int(g) for g in args.games.split(",") if g.strip()}
    if explicit:
        years = sorted({int(str(g)[:4]) for g in explicit} | (set(years) if args.seasons else set()))
    seasons = [season_id(y) for y in priority_order(years, args.priority_from)]
    print(f"bu.lake.backfill — lake {lake.root}\n  seasons {', '.join(seasons)} | types {gtypes} | "
          f"endpoints {endpoints} | {args.rps} rps/host x {args.workers_per_host} workers")

    fetcher = Fetcher(lake, rps=args.rps, workers_per_host=args.workers_per_host,
                      retry_failed=args.retry_failed, current_start_year=cur, max_requests=args.max_requests)
    t0 = time.monotonic()

    # Phase 0: game lists.
    if not args.build_only:
        for s in seasons:
            if int(s[:4]) < cur and os.path.exists(lake.raw_path("schedule", s, s)):
                continue
            if refresh_game_list(lake, fetcher, s) != "ok":
                print(f"  [ERROR] game list for {s} could not be fetched")
                if int(s[:4]) >= cur:
                    return 1
    plan: dict[str, list[int]] = {}
    full_plan: dict[str, list[int]] = {}
    for s in seasons:
        sched = schedule_games(lake, s, gtypes)
        ids = [int(g) for g in sched["game_id"]] if len(sched) else []
        full_plan[s] = ids
        if explicit:
            ids = sorted(g for g in explicit if str(g).startswith(s[:4]))
        elif args.sample:
            ids = sample_games(ids, args.sample)
        plan[s] = ids
    no_list = [s for s in seasons if not os.path.exists(lake.raw_path("schedule", s, s))]
    if no_list:
        print(f"  [WARN] no cached game list for {', '.join(no_list)}: those seasons plan 0 games "
              f"(run without --build-only to fetch it)")
    print("  games: " + ", ".join(f"{s}: {len(plan[s])}" + (f"/{len(full_plan[s])}" if len(plan[s]) != len(full_plan[s]) else "")
                                   for s in seasons))

    est0 = estimate(lake, fetcher, plan, endpoints, args.rps, args.workers_per_host)
    print_estimate(est0, "Plan for this run")
    if args.estimate:
        if plan != full_plan:
            print_estimate(estimate(lake, fetcher, full_plan, endpoints, args.rps, args.workers_per_host),
                           "Full backfill of the requested seasons")
        return 0

    # Phase 1 + 2: per-game endpoints (all hosts in parallel), then rosters.
    if not args.build_only:
        game_eps = [e for e in endpoints if e in GAME_ENDPOINTS]
        tasks = [Task(ep, s, str(g)) for s in seasons for g in plan[s] for ep in game_eps
                 if not (ep == "shifts" and os.path.exists(lake.raw_path("shifts_alt", s, g)))]
        res = fetcher.run(tasks, label="games")
        print(f"  games phase: {res}")
        if "shifts" in game_eps:
            for s in seasons:
                n = stored_shift_charts(lake, s, plan[s])
                if n:
                    print(f"  {s}: {n} shift charts taken from the season shifts CSV (REST feed empty)")
        if "roster" in endpoints:
            rtasks = [Task("roster", s, abbr) for s in seasons for abbr in season_teams(lake, s, plan[s])]
            res = fetcher.run(rtasks, label="rosters")
            print(f"  rosters phase: {res}")
        compact_manifest(lake)

    observed = {h: st.as_dict() for h, st in fetcher.stats.items()}
    throughput = {"elapsed_s": round(time.monotonic() - t0, 1), "hosts": observed}
    if observed:
        print("\n== Throughput (this run) ==")
        for h, o in observed.items():
            gz = (o["bytes_gz"] / o["ok"]) if o["ok"] else 0
            rate = "n/a" if o["achieved_rps"] is None else f"{o['achieved_rps']:.2f}"
            print(f"  {h:<20} {o['requests']:>6} requests in {o['elapsed_s']:>7.1f} s = {rate} rps "
                  f"| mean latency {o['mean_latency_s']} s | {o['ok']} ok, {o['empty']} empty/not final, "
                  f"{o['missing']} 404, {o['errors']} errors | mean {gz / 1000:.1f} KB gz")
    est_full = estimate(lake, fetcher, full_plan, endpoints, args.rps, args.workers_per_host, observed)
    print_estimate(est_full, "Remaining full backfill of the requested seasons (measured rates)")
    throughput["remaining_full_backfill"] = est_full
    os.makedirs(lake.dq_dir, exist_ok=True)
    throughput["finished_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    throughput["argv"] = list(argv) if argv is not None else sys.argv[1:]
    with open(os.path.join(lake.dq_dir, "throughput_latest.json"), "w") as f:
        json.dump(throughput, f, indent=2, default=str)
    if observed:
        with open(os.path.join(lake.dq_dir, "throughput_history.jsonl"), "a") as f:
            f.write(json.dumps({k: throughput[k] for k in ("finished_at", "argv", "elapsed_s", "hosts")},
                               default=str) + "\n")

    # Phase 3: build.
    built = []
    if not args.no_build:
        for s in sorted(seasons):
            if plan[s]:
                build_season(lake, s, plan[s] if (explicit or args.sample) else None, jobs=args.jobs)
                built.append(s)

    # Phase 4: DQ gate.
    if not args.no_dq and built:
        from .dq import run_dq, summarize
        targets = {s: plan[s] for s in built}
        report = run_dq(lake, built, targets=targets, full_targets={s: full_plan[s] for s in built})
        path = report["path"]
        print(summarize(report))
        print(f"  DQ report: {path}")
        if args.strict_dq and not report["pass"]:
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
