"""backfill_player_stats: stored box scores follow the NHL's corrections.

python3 -m pytest pipeline/tests/test_player_boxscores.py -q
"""
from datetime import date

import pandas as pd
import pytest

import backfill_player_stats as B
from season import START_YEAR, season_file

OLD, LATE, NEW, LAST = (START_YEAR * 1_000_000 + 20_000 + n for n in (1, 2, 3, 4))
DAYS = {OLD: "2026-10-01", LATE: "2026-10-02", NEW: "2026-10-19", LAST: "2026-10-20"}


def _box(gid, assists=0, decided=True, number=11):
    """Home 1 (skater) and 9 (goalie, won) against away 5 and 8."""
    skater = lambda pid, **kw: {"playerId": pid, "name": {"default": f"P. {pid}"}, "position": "C", "toi": "20:00", **kw}  # noqa: E731
    goalie = lambda pid, how: {"playerId": pid, "name": {"default": f"G. {pid}"}, "sweaterNumber": 30, "toi": "60:00",  # noqa: E731
                               "shotsAgainst": 20, "saves": 19, "goalsAgainst": 1, "savePctg": 0.95,
                               **({"decision": how} if decided else {})}
    return {"id": gid, "gameDate": DAYS[gid], "homeTeam": {"id": 10, "abbrev": "AAA"}, "awayTeam": {"id": 20, "abbrev": "BBB"},
            "playerByGameStats": {
                "homeTeam": {"forwards": [skater(1, sweaterNumber=number, assists=assists)], "defense": [], "goalies": [goalie(9, "W")]},
                "awayTeam": {"forwards": [skater(5, sweaterNumber=12)], "defense": [], "goalies": [goalie(8, "O")]}}}


@pytest.fixture
def season(tmp_path, monkeypatch):
    """Three stored games (LATE without decisions), a fourth not stored yet; ``pages`` is what the NHL serves."""
    pages, read = {}, []
    monkeypatch.setattr(B, "pipeline_path", lambda f: str(tmp_path / f))
    monkeypatch.setattr(B, "public_path", lambda f: str(tmp_path / f))
    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(tmp_path / "manifest.json"))
    monkeypatch.setattr(B, "RateLimiter", lambda rps: type("Now", (), {"wait": lambda self: None})())
    monkeypatch.setattr(B, "get_boxscore", lambda gid: read.append(gid) or pages.get(gid))
    pd.DataFrame({"game_id": list(DAYS), "game_date": list(DAYS.values()), "sog_for": 0, "saves_for": 2 * 19}).to_csv(
        tmp_path / season_file("gamestats"), index=False)
    path = tmp_path / season_file("player_stats")
    stored = [r for g in (OLD, LATE, NEW) for r in B.parse_boxscore(g, _box(g, decided=g != LATE))]
    pd.DataFrame(stored).to_csv(path, index=False)
    return path, pages, read


def test_a_full_run_takes_the_nhl_corrections(season):
    path, pages, read = season
    before = path.read_text().splitlines()
    pages.update({g: _box(g, assists=1) for g in DAYS})
    res = B.main(recheck=True, today=date(2026, 10, 21))
    assert sorted(read) == [LATE, NEW, LAST]                         # old and decided: not read again
    assert res["status"] == "ok" and res["rows_written"] == 12
    got = pd.read_csv(path)
    one = got[got.player_id == 1].set_index("game_id")
    assert one.assists.to_dict() == {OLD: 0, LATE: 1, NEW: 1, LAST: 1}
    assert not got.duplicated(["game_id", "player_id"]).any() and list(got.game_id) == sorted(got.game_id)
    assert set(got.loc[got.game_id == LATE, "decision"].dropna()) == {"W", "O"}
    assert path.read_text().splitlines()[:5] == before[:5]           # an untouched game keeps its exact text


def test_a_lite_run_reads_only_the_games_it_lacks(season):
    path, pages, read = season
    pages[LAST] = _box(LAST, number=None)
    res = B.main(today=date(2026, 10, 21))
    assert read == [LAST]
    assert res["status"] == "fail" and "1 without a winning goalie" in res["reason"]     # LATE is still undecided
    assert ",P. 1,11,C," in path.read_text() and ",P. 1,,C," in path.read_text()         # whole numbers stay whole


def test_an_unfinished_or_unreadable_page_never_replaces_stored_rows(season):
    path, pages, read = season
    before = path.read_text()
    pages[NEW] = _box(NEW, assists=3, decided=False)                 # the other pages are down
    res = B.main(recheck=True, today=date(2026, 10, 21))
    assert sorted(read) == [LATE, NEW, LAST] and path.read_text() == before
    assert res["status"] == "fail" and res["reason"].startswith("1 finished games not stored")


def test_a_settled_game_must_agree_with_its_team_rows(season, tmp_path):
    path, pages, read = season
    pages.update({g: _box(g) for g in DAYS})
    teams = tmp_path / season_file("gamestats")
    gs = pd.read_csv(teams)
    gs.loc[gs.game_id.isin([OLD, NEW]), "saves_for"] += 1            # OLD is past the re-read window, NEW still in it
    gs.to_csv(teams, index=False)
    res = B.main(recheck=True, today=date(2026, 10, 21))
    assert res["status"] == "fail" and res["reason"] == f"shots or saves unlike the team rows in [{OLD}]"
