"""B4/B6: scraper numbering, retry of failed games, game-type filter, official PP/PK, the NHL's later corrections.

python3 -m pytest pipeline/tests/test_reliability_scraper.py -q   (network: set PONYXG_OFFLINE=1 to skip)
"""
import json
import os
import sys
from datetime import date

import pandas as pd
import pytest

PIPELINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PIPELINE)

import scrape_games as sg  # noqa: E402
import season  # noqa: E402

OFFLINE = os.environ.get("PONYXG_OFFLINE") == "1"
S2526 = os.path.join(PIPELINE, "nhl_season_2025_2026_gamestats.csv")


@pytest.fixture
def tmp_manifest(tmp_path, monkeypatch):
    m = tmp_path / "manifest.json"
    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(m))
    return m


def test_season_helpers():
    assert season.game_type_of(2026020001) == "02"
    assert season.game_type_of("2026030111") == "03"
    assert season.season_id_of_game_id(2025021300) == "20252026"
    df = pd.DataFrame({"game_id": [2026010001, 2026020001, 2026030001, 2025020001, 2026090001]})
    assert list(season.filter_game_types(df, start_year=2026)["game_id"]) == [2026020001, 2026030001]
    from datetime import datetime, timezone
    # 01:30 UTC on Sep 30 is still Sep 29 in New York
    assert str(season.today_local(datetime(2026, 9, 30, 1, 30, tzinfo=timezone.utc))) == "2026-09-29"


def test_recompute_matches_full_season_rescrape():
    """The fully re-scraped 2025-26 regular season is the ground truth."""
    df = pd.read_csv(S2526, low_memory=False)
    r = sg.recompute_sequence_fields(df)
    old = df.set_index(["game_id", "team"])
    new = r.set_index(["game_id", "team"]).loc[old.index]
    reg = old.index.get_level_values(0).astype(str).str[4:6] == "02"
    for c in ["team_game_number", "opponent_game_number", "is_b2b", "is_3in4", "is_4in6", "is_6in9"]:
        assert (old.loc[reg, c].values == new.loc[reg, c].values).all(), c
    # date-derived b2b count
    x = r[r.game_id.astype(str).str[4:6] == "02"].copy()
    x["d"] = pd.to_datetime(x.game_date)
    x = x.sort_values(["team", "d"])
    derived = int(((x.d - x.groupby("team")["d"].shift()).dt.days == 1).sum())
    assert int(x["is_b2b"].sum()) == derived
    # one game #1 per team per game type
    ones = r[r.team_game_number == 1]
    assert ones.groupby(ones.game_id.astype(str).str[4:6])["team"].nunique().to_dict() == {"02": 32, "03": 16}


def test_incremental_numbering_seeded_from_existing():
    """The January bug: an incremental run numbered every team's first game
    of the window as game 1. Recompute over (existing + new) must not."""
    df = pd.read_csv(S2526, low_memory=False)
    df = df[df.game_id.astype(str).str[4:6] == "02"]
    old = df[df.game_date < "2026-01-01"].copy()
    jan = df[(df.game_date >= "2026-01-01") & (df.game_date < "2026-02-01")].copy()
    jan[["team_game_number", "opponent_game_number", "is_b2b"]] = [1, 1, 0]   # what the old loop produced
    r = sg.recompute_sequence_fields(pd.concat([old, jan]))
    rj = r[r.game_date >= "2026-01-01"]
    assert int((rj.team_game_number == 1).sum()) == 0
    truth = df.set_index(["game_id", "team"]).loc[list(zip(rj.game_id, rj.team))]
    assert (truth["team_game_number"].values == rj["team_game_number"].values).all()
    assert int(rj["is_b2b"].sum()) == int(truth["is_b2b"].sum())


@pytest.mark.skipif(OFFLINE, reason="network")
def test_failed_game_is_retried_next_run(tmp_path, tmp_manifest, monkeypatch):
    """Integration: a PBP failure is recorded and the game is fetched next run."""
    df = pd.read_csv(S2526, low_memory=False)
    df[df.game_date < "2026-01-01"].to_csv(tmp_path / "nhl_season_2025_2026_gamestats.csv", index=False)
    victim = int(df[df.game_date == "2026-01-02"].game_id.iloc[0])

    monkeypatch.setenv("PONYXG_HTTP_FAULTS", f"gamecenter/{victim}/play-by-play=500")
    import http_utils
    monkeypatch.setattr(http_utils.time, "sleep", lambda s: None)
    r1 = sg.main([], start_year=2025, workdir=str(tmp_path), end_date=date(2026, 1, 3), pause=0)
    assert str(victim) in r1["failed"]
    pend = json.loads((tmp_path / "pending_failed.json").read_text())
    assert str(victim) in pend and pend[str(victim)]["attempts"] == 1
    g1 = pd.read_csv(tmp_path / "nhl_season_2025_2026_gamestats.csv")
    assert victim not in set(g1.game_id)

    monkeypatch.delenv("PONYXG_HTTP_FAULTS")
    r2 = sg.main([], start_year=2025, workdir=str(tmp_path), end_date=date(2026, 1, 3), pause=0)
    assert r2["failed"] == [] and str(victim) in r2["recovered"]
    g2 = pd.read_csv(tmp_path / "nhl_season_2025_2026_gamestats.csv")
    assert victim in set(g2.game_id)
    assert json.loads((tmp_path / "pending_failed.json").read_text()) == {}

    # numbering / rest flags of the scraped window match the full-season truth
    truth = df.set_index(["game_id", "team"])
    got = g2[g2.game_date >= "2026-01-01"].set_index(["game_id", "team"])
    t = truth.loc[got.index]
    assert int((got.team_game_number == 1).sum()) == 0
    for c in ["team_game_number", "opponent_game_number", "is_b2b", "is_3in4"]:
        assert (t[c].values == got[c].values).all(), c
    # standings check as of the window end passes for all 32 teams
    assert r2["verify"]["status"] == "ok", r2["verify"]


HOME, AWAY = 22, 20     # Oilers, Flames


def _feed(gid, *plays):
    """A finished game: ``plays`` are (code, period, clock, team, details)."""
    rows = [(520, 1, "00:00", None, {})] + list(plays) + [(524, 3, "20:00", None, {})]
    return {"id": gid, "gameState": "OFF", "homeTeam": {"id": HOME, "abbrev": "EDM", "commonName": {"default": "Oilers"}},
            "awayTeam": {"id": AWAY, "abbrev": "CGY", "commonName": {"default": "Flames"}}, "rosterSpots": [],
            "plays": [{"eventId": n, "sortOrder": n, "typeCode": code, "timeInPeriod": clock,
                       "situationCode": d.pop("situation", "1551"),
                       "periodDescriptor": {"number": p, "periodType": "REG" if p < 4 else "OT"},
                       "details": {**({"eventOwnerTeamId": team, "xCoord": 60, "yCoord": 5} if team else {}), **d}}
                      for n, (code, p, clock, team, d) in enumerate([(*r[:4], dict(r[4])) for r in rows], 1)]}


SAVED, WRIST = {"shotType": "wrist", "goalieInNetId": 1}, {"shotType": "wrist", "goalieInNetId": 1, "scoringPlayerId": 7}


def test_an_own_goal_is_no_shot():
    """The attackers get the goal, nobody a shot; save % is saves over the shots the goalie faced."""
    feed = _feed(2026020001,
                 (506, 1, "05:00", HOME, SAVED), (506, 1, "06:00", HOME, SAVED), (505, 1, "07:00", HOME, WRIST),
                 (505, 2, "03:00", HOME, {"goalieInNetId": 1, "scoringPlayerId": 7}),                  # own goal
                 (506, 2, "04:00", AWAY, SAVED), (506, 3, "10:00", HOME, SAVED),
                 (505, 3, "18:00", HOME, {"situation": "0651", "shotType": "wrist", "scoringPlayerId": 7}),   # empty net
                 (505, 3, "19:00", HOME, {"situation": "0651", "scoringPlayerId": 7}))                 # own goal into it
    rows, shots = sg.aggregate_game_stats(feed, feed, "2026-10-10")
    home, away = ({r["home_away"]: r for r in rows}[s] for s in ("Home", "Away"))
    assert (home["goals_for"], home["sog_for"], home["attempts_for"], away["sog_ag"]) == (4, 5, 7, 5)
    assert (home["sog_for_1P"], home["sog_for_2P"], home["sog_for_3P"]) == (3, 0, 2)
    assert (away["saves_for"], away["shots_faced"], away["save_percentage"]) == (3, 4, 0.75)
    assert [away[f"shots_faced_{p}"] for p in ("1P", "2P", "3P", "OT")] == [3, 0, 1, 0]
    assert [away[f"saves_for_{p}"] for p in ("1P", "2P", "3P", "OT")] == [2, 0, 1, 0]
    assert (home["saves_for"], home["shots_faced"], home["save_percentage"]) == (1, 1, 1.0)
    assert home["save_percentage_against"] == 0.75 and len(shots) == 8
    assert max((r["home_sog"], r["away_sog"]) for r in sg.extract_pbp_rows(feed, feed, "2026-10-10")) == (5, 1)


@pytest.fixture
def scraper(tmp_path, tmp_manifest, monkeypatch):
    """Two stored games, one before the re-read window and one in it; ``pages`` is what the NHL serves now."""
    old, new = 2026020001, 2026020002
    days = {old: date(2026, 10, 10), new: date(2026, 10, 19)}
    pages = {g: _feed(g, (506, 1, "05:00", HOME, SAVED), (505, 2, "06:00", AWAY, WRIST), (507, 3, "06:30", HOME, {"shotType": "snap"}))
             for g in days}
    read = []
    monkeypatch.setattr(sg, "completed_schedule_games", lambda *a, **k: ({g: (d, pages[g] or {"id": g}) for g, d in days.items()}, True))
    monkeypatch.setattr(sg, "get_pbp", lambda g: read.append(g) or pages[g])
    monkeypatch.setattr(sg, "get_boxscore", lambda g: None)
    files = [tmp_path / season.season_file(k, 2026) for k in ("gamestats", "shots")]

    def run(*argv):
        read.clear()
        return sg.main(list(argv), start_year=2026, workdir=str(tmp_path), end_date=date(2026, 10, 20), verify=False, pause=0)
    assert run()["games_added"] == 2
    # What later stages put on the rows: the NHL's own power plays and the shots' xG.
    gs, sh = (pd.read_csv(f) for f in files)
    gs[["pp_opportunities", "st_official"]] = [4, 1]
    gs["xG_for"], sh["xg_raw"] = 2.5, 0.1
    gs.to_csv(files[0], index=False), sh.to_csv(files[1], index=False)
    return old, new, pages, read, files, run


def test_stored_games_follow_the_nhl_corrections(scraper):
    """A recent game is read again; what the NHL changed replaces the stored rows, all else keeps its text."""
    old, new, pages, read, (gs, sh), run = scraper
    before = gs.read_text(), sh.read_text()
    assert run()["games_corrected"] == 0 and read == [new]
    assert (gs.read_text(), sh.read_text()) == before

    # A shot of the home team is taken away, one of the away team is added.
    fixed = [(505, 2, "06:00", AWAY, WRIST), (506, 3, "06:00", AWAY, SAVED), (507, 3, "06:30", HOME, {"shotType": "snap"})]
    pages.update({g: _feed(g, *fixed) for g in (old, new)})
    res = run()
    assert (res["status"], res["games_corrected"], res["games_added"]) == ("ok", 1, 0) and read == [new]
    g = pd.read_csv(gs).set_index(["game_id", "home_away"])
    assert g.sog_for.to_dict() == {(old, "Home"): 1, (old, "Away"): 1, (new, "Home"): 0, (new, "Away"): 2}
    assert (g.pp_opportunities == 4).all() and (g.st_official == 1).all()          # the official count stays
    s = pd.read_csv(sh)
    assert s.groupby("game_id").size().to_dict() == {old: 3, new: 3}
    assert s[s.game_id == new].xg_raw.isna().all() and s[s.game_id == old].xg_raw.notna().all()     # scored again next
    assert gs.read_text().splitlines()[1:3] == before[0].splitlines()[1:3]
    assert run()["games_corrected"] == 0

    assert run("--full")["games_corrected"] == 1 and read == [old, new]


def test_an_unfinished_page_never_replaces_stored_rows(scraper):
    old, new, pages, read, (gs, sh), run = scraper
    before = gs.read_text(), sh.read_text()
    cut = _feed(new, (506, 1, "05:00", HOME, SAVED))
    cut["plays"].pop()                                                             # stops before the game's end
    for page in (cut, None):
        pages[new] = page
        res = run()
        assert read == [new] and (res["status"], res["failed"], res["games_corrected"]) == ("ok", [], 0)
        assert (gs.read_text(), sh.read_text()) == before


def test_a_dead_feed_is_left_alone_after_three_misses(scraper, monkeypatch):
    old, new, pages, read, files, run = scraper
    gs = pd.read_csv(files[0])
    more = [gs.assign(game_id=2026020002 + n, game_date="2026-10-19") for n in range(1, 6)]
    pd.concat([gs, *(m.iloc[:2] for m in more)]).to_csv(files[0], index=False)
    ids = [new] + [2026020002 + n for n in range(1, 6)]
    monkeypatch.setattr(sg, "completed_schedule_games", lambda *a, **k: ({g: (date(2026, 10, 19), {"id": g}) for g in ids}, True))
    pages.update({g: None for g in ids})
    assert run()["status"] == "ok" and read == ids[:3]


def test_the_window_reaches_back_from_the_last_full_run(tmp_manifest):
    """Every game is read once more after its third day, also when full runs were missing."""
    today = date(2026, 12, 20)
    assert season.recheck_since(today) == date(2026, 12, 17)                       # no run recorded
    for last, since in (("2026-12-20T17:00:00Z", 17), ("2026-12-20T02:00:00Z", 16), ("2026-12-12T17:00:00Z", 9)):
        tmp_manifest.write_text(json.dumps({"last_full_run": last}))
        assert season.recheck_since(today) == date(2026, 12, since)


def test_special_teams_take_the_nhl_counts(tmp_path, monkeypatch):
    """Rows on play-by-play counts and the last days' games are read from the right-rail; an older
    game that still has no official count fails the stage."""
    path, day = tmp_path / "gs.csv", {"now": date(2026, 1, 10)}
    monkeypatch.setattr(sg, "today_local", lambda: day["now"])
    games = [(2025020001, "2025-12-01", 1), (2025020002, "2025-12-02", 0), (2025020003, "2026-01-09", 1),
             (2025020004, "2026-01-09", 0)]
    pd.DataFrame([{"game_id": g, "game_date": d, "home_away": s, "pp_goals": 0, "pp_opportunities": 1, "pp_time": 90,
                   "pp_goals_against": 0, "pk_opportunities": 1, "pk_time": 90, "st_official": o}
                  for g, d, o in games for s in ("Home", "Away")]).to_csv(path, index=False)
    read = []

    def fetch(gid):
        read.append(int(gid))
        return None if gid == 2025020004 else {"Home": (1, 4), "Away": (0, 2)}
    res = sg.patch_special_teams(str(path), season_id="20252026", fetch=fetch)
    assert sorted(read) == [2025020002, 2025020003, 2025020004]
    assert res["status"] == "ok" and res["pending"] == 2 and res["missing"] == 0
    g = pd.read_csv(path).set_index(["game_id", "home_away"])
    cols = ["pp_goals", "pp_opportunities", "pp_goals_against", "pk_opportunities", "st_official"]
    assert list(g.loc[(2025020002, "Home"), cols]) == [1, 4, 0, 2, 1]
    assert list(g.loc[(2025020002, "Away"), cols]) == [0, 2, 1, 4, 1]
    assert list(g.loc[(2025020001, "Home"), cols]) == [0, 1, 0, 1, 1]           # official already: left alone
    assert list(g.loc[(2025020004, "Home"), cols]) == [0, 1, 0, 1, 0]           # not published yet
    assert (g.pp_time == 90).all()
    day["now"] = date(2026, 1, 20)
    res = sg.patch_special_teams(str(path), season_id="20252026", fetch=fetch)
    assert res["status"] == "fail" and res["missing"] == 2


@pytest.mark.skipif(OFFLINE, reason="network")
def test_official_power_plays_match_the_game_log():
    """Three 2025-26 games against the counts stored from the NHL's per-game team report."""
    df = pd.read_csv(S2526, low_memory=False)
    for gid in (2025020010, 2025020700, 2025021300):
        rows = df[df.game_id == gid].set_index("home_away")
        got = sg.official_power_plays(gid)
        assert got == {s: (rows.pp_goals[s], rows.pp_opportunities[s]) for s in ("Home", "Away")}, gid

