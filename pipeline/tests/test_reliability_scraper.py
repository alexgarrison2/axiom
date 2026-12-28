"""B4/B6: scraper numbering, retry of failed games, game-type filter, official PP/PK.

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

