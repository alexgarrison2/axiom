"""sm-lake-1: polite, resumable raw fetcher."""
import gzip
import json
import os
import threading
import time

import pytest

from bu.lake import backfill as BF
from bu.lake.backfill import parse_seasons, priority_order, refresh_game_list, stored_shift_charts
from bu.lake.build import sample_games, schedule_games
from bu.lake.fetch import Fetcher, Task, compact_manifest, load_manifest, read_raw
from bu.lake.paths import Lake
from bu.lake.ratelimit import RateLimiter
from bu.lake.sources import ENDPOINTS
from http_utils import HttpError


class FakeClock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t

    def sleep(self, d):
        self.t += d


def test_rate_limiter_spaces_request_starts():
    c = FakeClock()
    lim = RateLimiter(2.0, clock=c, sleep=c.sleep)
    starts = []
    for _ in range(5):
        lim.wait()
        starts.append(c())
    assert starts == [0.0, 0.5, 1.0, 1.5, 2.0]


def test_rate_limiter_is_thread_safe():
    # Deterministic: a frozen clock and a no-op sleep, so each wait() returns its slot's
    # offset.  Concurrent callers must get distinct, evenly spaced slots (no two
    # requests share a slot), whatever the thread interleaving.
    lim = RateLimiter(40.0, clock=lambda: 0.0, sleep=lambda d: None)
    slots, lock = [], threading.Lock()

    def go():
        for _ in range(25):
            d = lim.wait()
            with lock:
                slots.append(round(d * 40))
    ts = [threading.Thread(target=go) for _ in range(8)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert sorted(slots) == list(range(200))


def test_rate_limiter_holds_the_rate_in_real_time():
    # Real sleeps overshoot by a few ms, so individual gaps can shrink; the limiter
    # schedules starts on a fixed grid, so the span of n starts never does.
    lim = RateLimiter(40.0)
    starts, lock = [], threading.Lock()

    def go():
        for _ in range(5):
            lim.wait()
            with lock:
                starts.append(time.monotonic())
    ts = [threading.Thread(target=go) for _ in range(4)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    starts.sort()
    assert len(starts) == 20 and starts[-1] - starts[0] >= 19 / 40 - 0.03


def test_endpoints_use_explicit_seasons_and_two_hosts():
    assert ENDPOINTS["roster"].url("TOR", "20102011").endswith("/roster/TOR/20102011")
    assert ENDPOINTS["week"].url("2026-10-06", "20262027").endswith("/schedule/2026-10-06")
    assert {ENDPOINTS[e].host() for e in ("pbp", "boxscore", "rightrail", "roster", "week", "player")} == {
        "api-web.nhle.com"}
    assert ENDPOINTS["shifts"].host() == "api.nhle.com"
    for e in ENDPOINTS.values():
        assert "/now" not in e.url("1", "20262027") and "current" not in e.url("1", "20262027")


def _payloads():
    return {
        "play-by-play": {"id": 1, "gameState": "OFF", "plays": [{"eventId": 1}]},
        "boxscore": {"gameState": "OFF", "playerByGameStats": {"homeTeam": {}}},
        "right-rail": {"gameInfo": {}},
    }


def test_fetcher_caches_resumes_and_classifies(tmp_path):
    lake = Lake(str(tmp_path))
    calls = []

    def req(url):
        calls.append(url)
        if "shiftcharts" in url and "2026020002" in url:
            return json.dumps({"data": []}).encode()            # REST lag: not cached
        if "shiftcharts" in url:
            return json.dumps({"data": [{"typeCode": 517}]}).encode()
        if "2025020404" in url:
            raise HttpError(url, 404)
        for k, v in _payloads().items():
            if k in url:
                return json.dumps(v).encode()
        raise AssertionError(url)

    f = Fetcher(lake, rps=200, request_fn=req, current_start_year=2026, log=lambda *a: None)
    tasks = [Task(ep, "20262027", g) for g in ("2026020001", "2026020002") for ep in ("pbp", "boxscore", "rightrail", "shifts")]
    tasks.append(Task("pbp", "20252026", "2025020404"))
    res = f.run(tasks)
    assert res["ok"] == 7 and res["empty"] == 1 and res["404"] == 1
    p = lake.raw_path("pbp", "20262027", "2026020001")
    with gzip.open(p, "rb") as fh:
        assert json.loads(fh.read())["plays"] == [{"eventId": 1}]
    m = load_manifest(lake)
    assert m[("pbp", "2026020001")]["sha256"] and m[("shifts", "2026020002")]["status"] == "empty"

    # Resume: only the empty shift chart is retried; the closed-season 404 is not.
    calls.clear()
    f2 = Fetcher(lake, rps=200, request_fn=req, current_start_year=2026, log=lambda *a: None)
    f2.run(tasks)
    assert calls == [ENDPOINTS["shifts"].url("2026020002", "20262027")]
    calls.clear()
    Fetcher(lake, rps=200, request_fn=req, current_start_year=2026, retry_failed=True,
            log=lambda *a: None).run(tasks)
    assert any("2025020404" in c for c in calls)
    assert compact_manifest(lake) >= 9 and os.path.exists(lake.manifest_parquet)


def test_fetcher_retries_transient_errors_and_respects_budget(tmp_path):
    lake = Lake(str(tmp_path))
    n = {"c": 0}

    def flaky(url):
        n["c"] += 1
        if n["c"] < 3:
            raise HttpError(url, 503)
        return json.dumps(_payloads()["play-by-play"]).encode()

    f = Fetcher(lake, rps=500, request_fn=flaky, backoff=0.0, log=lambda *a: None)
    assert f.fetch_one(Task("pbp", "20232024", "2023020001")) == "ok"
    assert n["c"] == 3

    f = Fetcher(lake, rps=500, request_fn=lambda u: json.dumps(_payloads()["play-by-play"]).encode(),
                max_requests=2, log=lambda *a: None)
    res = f.run([Task("pbp", "20232024", f"20230200{i:02d}") for i in range(10, 20)])
    assert res.get("ok", 0) == 2 and res.get("stopped", 0) >= 1


def test_fetcher_rate_holds_per_host_with_parallel_workers(tmp_path):
    lake = Lake(str(tmp_path))
    starts, lock = [], threading.Lock()

    def req(url):
        with lock:
            starts.append((url.split("/")[2], time.monotonic()))
        return json.dumps({"data": [{"typeCode": 517}]} if "shiftcharts" in url
                          else _payloads()["play-by-play"]).encode()
    f = Fetcher(lake, rps=20, workers_per_host=3, request_fn=req, log=lambda *a: None)
    tasks = [Task("pbp", "20232024", str(2023020100 + i)) for i in range(8)] + \
            [Task("shifts", "20232024", str(2023020100 + i)) for i in range(8)]
    f.run(tasks)
    for host in ("api-web.nhle.com", "api.nhle.com"):
        ts = sorted(t for h, t in starts if h == host)
        assert len(ts) == 8
        assert ts[-1] - ts[0] >= 7 / 20 - 0.03          # 8 starts span >= 7 slots
        assert f.stats[host].as_dict()["achieved_rps"] <= 20 * 1.15


def test_cli_helpers():
    assert parse_seasons("2010-2012,2015") == [2010, 2011, 2012, 2015]
    with pytest.raises(SystemExit):
        parse_seasons("2005-2010")
    assert priority_order([2010, 2017, 2018, 2025], 2018) == [2025, 2018, 2017, 2010]
    ids = list(range(2023020001, 2023021313))
    s = sample_games(ids, 4)
    assert len(s) == 4 and s == sorted(s) and s[0] > ids[0] and s[-1] < ids[-1]


# ------------------------------------------------------------------ the season's game list

S27 = "20262027"


def _week(day, nxt, *games):
    """One /v1/schedule/{day} payload: games = (id, date, state[, season])."""
    days = {}
    for gid, d, state, *season in games:
        days.setdefault(d, []).append({"id": gid, "season": int(season[0]) if season else int(S27), "gameType": 2,
                                       "gameState": state, "homeTeam": {"id": 1}, "awayTeam": {"id": 2}})
    return {"nextStartDate": nxt, "gameWeek": [{"date": d, "games": g} for d, g in days.items()]}


def _league(weeks, calls, broken=()):
    def req(url):
        day = url.rsplit("/", 1)[1]
        calls.append(day)
        if day in broken:
            raise HttpError(url, 400)
        return json.dumps(weeks[day]).encode()
    return req


def test_game_list_is_read_from_the_weekly_schedule(tmp_path):
    from datetime import date
    lake, calls = Lake(str(tmp_path)), []
    weeks = {
        "2026-09-01": _week("2026-09-01", "2026-10-06"),
        "2026-10-06": _week("2026-10-06", "2026-10-13", (2026020001, "2026-10-06", "OFF"),
                            (2026020002, "2026-10-07", "FINAL")),
        "2026-10-13": _week("2026-10-13", "2026-10-20", (2026020003, "2026-10-13", "OFF"),
                            (2026020004, "2026-10-14", "LIVE")),
        "2026-10-20": _week("2026-10-20", None, (2026020005, "2026-10-20", "FUT")),
    }

    def run(today, broken=()):
        calls.clear()
        f = Fetcher(lake, rps=500, retries=1, request_fn=_league(weeks, calls, broken), log=lambda *a: None)
        return refresh_game_list(lake, f, S27, today=date.fromisoformat(today))

    assert run("2026-10-14") == "ok"
    assert calls == ["2026-09-01", "2026-10-06", "2026-10-13"]            # nothing past today
    finals = lambda: schedule_games(lake, S27)["game_id"].tolist()   # noqa: E731  (final games only)
    assert finals() == [2026020001, 2026020002, 2026020003]

    # Finished weeks come from the lake; the week with an unfinished game is read again.
    weeks["2026-10-13"]["gameWeek"][1]["games"][0]["gameState"] = "OFF"
    assert run("2026-10-14") == "ok" and calls == ["2026-10-13"]
    assert finals()[-1] == 2026020004

    # A failed week is an error and leaves the stored list as it was.
    before = read_raw(lake.raw_path("schedule", S27, S27))
    assert run("2026-10-21", broken=("2026-10-20",)) == "error"
    assert read_raw(lake.raw_path("schedule", S27, S27)) == before


def test_backfill_stops_when_the_current_game_list_fails(tmp_path, monkeypatch):
    """2026-12-02..16: a failed game list was a warning, so the season froze at 444 games while the
    refresh kept succeeding."""
    from season import START_YEAR
    monkeypatch.setattr(BF, "refresh_game_list", lambda *a, **k: "error")
    monkeypatch.setattr(BF, "build_season", lambda *a, **k: pytest.fail("built from an old game list"))
    assert BF.main(["--seasons", str(START_YEAR), "--lake-dir", str(tmp_path), "--no-dq"]) == 1


def test_empty_shift_feed_is_filled_from_the_pipelines_own_chart(tmp_path):
    lake = Lake(str(tmp_path / "lake"))
    rows = []

    def chart(gid, upto=1200, pid0=100):
        for team, base in ((1, pid0), (2, pid0 + 50)):
            for p in (1, 2, 3):
                rows.extend((gid, p, 0, upto, base + k, "x", team, "T") for k in range(6))
    chart(2026020001)                       # complete
    chart(2026020002, upto=300)             # a partial capture
    chart(2026020003)                       # complete, but the REST feed has it
    csv = tmp_path / "shifts.csv"
    csv.write_text("game_id,period,start_seconds,end_seconds,player_id,player_name,team_id,team_abbrev\n"
                   + "\n".join(",".join(map(str, r)) for r in rows))
    p = lake.raw_path("shifts", S27, 2026020003)
    os.makedirs(os.path.dirname(p))
    with gzip.open(p, "wt") as f:
        json.dump({"data": [{"typeCode": 517}]}, f)

    ids = [2026020001, 2026020002, 2026020003, 2026020004]
    assert stored_shift_charts(lake, S27, ids, csv_path=str(csv)) == 1
    assert [os.path.exists(lake.raw_path("shifts_alt", S27, g)) for g in ids] == [True, False, False, False]
    assert stored_shift_charts(lake, S27, ids, csv_path=str(csv)) == 0            # written once

    from bu.lake.parse import parse_shifts
    df, qa = parse_shifts(read_raw(lake.raw_path("shifts_alt", S27, 2026020001)), 2026020001, S27, {}, (1, 2))
    assert len(df) == 36 and qa["n_shift_bad_times"] == 0
    assert set(df["duration_s"]) == {1200} and df["game_end_s"].max() == 3600


def test_bio_comes_from_player_pages_for_new_skaters_only(tmp_path, monkeypatch):
    import pandas as pd
    from bu.rapm.bio import build_players
    from bu.rapm.paths import RapmPaths
    lake = Lake(str(tmp_path))
    paths = RapmPaths(lake)
    t = lake.table_path("players", S27)
    os.makedirs(os.path.dirname(t))
    pd.DataFrame({"player_id": [1, 2, 3, 4, 5], "position": ["C", "D", "D", "G", "L"],
                  "games_dressed": [3, 3, 3, 3, 0]}).to_parquet(t)
    p = lake.raw_path("player", S27, 2)
    os.makedirs(os.path.dirname(p))
    with gzip.open(p, "wt") as f:
        json.dump({"playerId": 2, "position": "D", "birthDate": "2006-01-02", "shootsCatches": "L",
                   "firstName": {"default": "A"}, "lastName": {"default": "B"},
                   "draftDetails": {"year": 2024, "overallPick": 7},
                   "seasonTotals": [{"season": 20252026, "gameTypeId": 2, "leagueAbbrev": "AHL"},
                                    {"season": 20262027, "gameTypeId": 2, "leagueAbbrev": "NHL"}]}, f)
    asked = []
    monkeypatch.setattr(Fetcher, "run", lambda self, tasks, label="": asked.extend(x.key for x in tasks))

    # 1 is in the season pack, 4 is a goalie, 5 never dressed, 3's page cannot be fetched.
    df = build_players(paths, [S27], write=False, known=[1]).set_index("player_id")
    assert asked == ["2", "3"]
    assert df.loc[2, ["pos_group", "draft_overall", "first_season", "name"]].tolist() == ["D", 7, 20262027, "A B"]
    assert df.loc[3, "pos_group"] == "D" and pd.isna(df.loc[3, "draft_overall"])
    asked.clear()
    build_players(paths, [S27], write=False, known=[1])
    assert asked == ["3"]                    # the one that failed is looked up again, the rest are cached
