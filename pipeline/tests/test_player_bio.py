"""fetch_player_bio: goalie order and rookie flags from our own game data."""
import json

import pandas as pd

import fetch_player_bio as F
from season import PREV_START_YEAR, START_YEAR, season_file


def _player(pid, last, born="1995-01-01"):
    return {"id": pid, "firstName": {"default": "A"}, "lastName": {"default": last}, "birthDate": born}


def test_goalies_are_ordered_by_games_with_injured_last(tmp_path, monkeypatch):
    monkeypatch.setattr(F, "public_path", lambda f: str(tmp_path / f))
    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(tmp_path / "manifest.json"))
    box = lambda year, games: pd.DataFrame(  # noqa: E731
        [{"game_id": year * 1000000 + 20000 + i, "player_id": p, "is_goalie": 1, "toi": toi}
         for p, toi, n in games for i in range(n)])
    box(START_YEAR, [(1, "00:00", 30), (2, "60:00", 20), (3, "60:00", 8), (4, "60:00", 25)]).to_csv(
        tmp_path / season_file("player_stats"), index=False)               # 1 only sat on the bench
    box(PREV_START_YEAR, [(1, "60:00", 5)]).to_csv(tmp_path / season_file("player_stats", PREV_START_YEAR), index=False)
    (tmp_path / "injuries.json").write_text(json.dumps([{"playerId": 4, "status": "Injured Reserve"}]))
    rosters = {t: {"goalies": [_player(5, "Zero"), _player(1, "Bench"), _player(2, "First"), _player(3, "Second"),
                               _player(4, "Hurt")]} for t in F.NHL_TEAMS}
    out = F.build_team_goalies(rosters, output_file=str(tmp_path / "team_goalies.json"))
    assert out["DAL"] == ["A First", "A Second", "A Bench", "A Zero", "A Hurt"]


def test_rookies_by_the_nhl_rule(tmp_path, monkeypatch):
    monkeypatch.setattr(F, "pipeline_path", lambda f: str(tmp_path / f))
    young, old = f"{START_YEAR - 21}-01-01", f"{START_YEAR - 27}-01-01"
    games = lambda pid, year, n: [{"game_id": year * 1000000 + 20000 + i, "player_id": pid} for i in range(n)]  # noqa: E731
    pd.DataFrame(games(2, START_YEAR - 2, 26) + games(3, START_YEAR - 2, 7) + games(4, START_YEAR - 2, 7)).to_csv(
        tmp_path / "nhl_historical_skater_games.csv", index=False)
    pd.DataFrame(games(3, PREV_START_YEAR, 7) + games(4, PREV_START_YEAR, 6)).to_csv(
        tmp_path / season_file("skater_games", PREV_START_YEAR), index=False)
    skaters = [_player(1, "New", young), _player(2, "Regular", young), _player(3, "TwoCups", young),
               _player(4, "OneCup", young), _player(5, "TooOld", old)]
    assert F.skater_rookies({"DAL": {"forwards": skaters[:3], "defensemen": skaters[3:]}}) == {1, 4}
