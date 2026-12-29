"""The playoff archive gives every goalie his own line: a pulled starter, his reliever, own goals, empty nets, accents."""
import json
import os
import shutil

import pandas as pd
import pytest

import build_playoff_archive as archive
from paths import public_path

GAME = 2030030111
STARTER, RELIEVER, VISITOR, BACKUP, SCORER, DEFENDER = 8470001, 8470002, 8470003, 8470004, 8480001, 8480002
BOS, MTL = 6, 8
SAVE, GOAL, MISS = 506, 505, 507


def _shots():
    rows = [
        (SAVE, MTL, SCORER, STARTER, "wrist"), (GOAL, MTL, SCORER, STARTER, "wrist"), (GOAL, MTL, SCORER, STARTER, "snap"),
        (SAVE, MTL, SCORER, RELIEVER, "wrist"), (MISS, MTL, SCORER, RELIEVER, "wrist"),
        (GOAL, MTL, SCORER, RELIEVER, "Unknown"),  # own goal: a goal against, no shot on goal
        (GOAL, MTL, SCORER, None, "wrist"),        # empty net: on nobody
        (SAVE, BOS, DEFENDER, VISITOR, "slap"),
    ]
    return pd.DataFrame([{
        "game_id": GAME, "event_id": i, "time_seconds": 100 * i, "period": 1 if goalie == STARTER else 3, "team_id": team,
        "player_id": player, "shot_type": kind, "x": 80, "y": 0, "distance": 9.0, "angle": 0.0,
        "strength_state": "5v5" if goalie else "EmptyNet", "is_goal": int(event == GOAL), "event_type": event,
        "xG": 0.25, "xG_flurry_adj": 0.25, "goalie_id": goalie,
    } for i, (event, team, player, goalie, kind) in enumerate(rows, 1)])


def _shifts():
    on = [(STARTER, "Al Starter", BOS, "BOS", [1]), (RELIEVER, "Bo Reliever", BOS, "BOS", [2, 3]),
          (VISITOR, "Cy VisÃ®tor", MTL, "MTL", [1, 2, 3]), (SCORER, "Di Scorer", MTL, "MTL", [1, 2, 3]),
          (DEFENDER, "Ed Defender", BOS, "BOS", [1, 2, 3])]
    return pd.DataFrame([{"game_id": GAME, "period": p, "start_seconds": 0, "end_seconds": 1200, "player_id": pid,
                          "player_name": name, "team_id": team, "team_abbrev": tri}
                         for pid, name, team, tri, periods in on for p in periods])


def _nhl(path, default=None):
    def goalie(pid, toi):
        return {"playerId": pid, "position": "G", "name": {"default": "X. Short"}, "toi": toi}
    top, bottom = {"abbrev": "BOS"}, {"abbrev": "MTL"}
    if path.startswith("playoff-bracket/"):
        return {"series": [{"seriesLetter": "A", "playoffRound": 1, "topSeedTeam": top, "bottomSeedTeam": bottom,
                            "topSeedWins": 0, "bottomSeedWins": 1}]}
    if path.startswith("schedule/playoff-series/"):
        return {"games": [{"id": GAME, "gameNumber": 1, "gameState": "OFF", "startTimeUTC": "2031-04-20T23:00:00Z",
                           "homeTeam": {"abbrev": "BOS", "score": 0}, "awayTeam": {"abbrev": "MTL", "score": 4},
                           "gameOutcome": {"lastPeriodType": "REG"}}]}
    if path.endswith("/boxscore"):
        return {"playerByGameStats": {
            "homeTeam": {"defense": [{"playerId": DEFENDER, "position": "D"}], "goalies": [goalie(STARTER, "19:50"), goalie(RELIEVER, "38:10")]},
            "awayTeam": {"forwards": [{"playerId": SCORER, "position": "C"}], "goalies": [goalie(BACKUP, "00:00"), goalie(VISITOR, "60:00")]}}}
    return default


@pytest.fixture
def build(tmp_path, monkeypatch):
    shutil.copy(public_path("nhl_teams.csv"), tmp_path)
    monkeypatch.setattr(archive, "PIPELINE_DIR", str(tmp_path))
    monkeypatch.setattr(archive, "PUBLIC_DATA_DIR", str(tmp_path))
    monkeypatch.setattr(archive, "nhl", _nhl)
    for kind, rows in (("shots", _shots()), ("shifts", _shifts())):
        rows.to_csv(tmp_path / archive.season.season_file(kind, 2030), index=False)

    def run(**kw):
        summary = archive.build("20302031", **kw)
        return summary, json.loads((tmp_path / "playoffs" / "2031" / f"{GAME}.json").read_text())
    return run


def _line(g):
    return g["name"], g["teamTriCode"], g["toiSeconds"], g["shotsAgainst"], g["saves"], g["goalsAgainst"], g["xGA"], g["gsax"], g["savePct"]


def test_every_goalie_gets_his_own_shots(build):
    summary, game = build()
    assert [_line(g) for g in game["goalies"]] == [
        ("Bo Reliever", "BOS", 2290, 1, 1, 1, 0.75, -0.25, 1.0),
        ("Al Starter", "BOS", 1190, 3, 1, 2, 0.75, -1.25, 0.333),
        ("Cy Visîtor", "MTL", 3600, 1, 1, 0, 0.25, 0.25, 1.0),
    ]
    assert [(p["name"], p["goals"], p["shots"], p["attempts"]) for p in game["players"]] == [("Di Scorer", 4, 5, 7), ("Ed Defender", 0, 1, 1)]
    assert [(g["playerId"], g["gp"], g["gsax"], g["svPct"]) for g in summary["leaders"]["goalies"]] == [
        (str(VISITOR), 1, 0.25, 1.0), (str(RELIEVER), 1, -0.25, 1.0), (str(STARTER), 1, -1.25, 0.333)]


def test_minutes_come_from_shifts_without_a_box_score(build):
    _, game = build(fetch_games=False)
    assert [(g["name"], g["toiSeconds"]) for g in game["goalies"]] == [("Bo Reliever", 2400), ("Al Starter", 1200), ("Cy Visîtor", 3600)]
    assert {p["name"] for p in game["players"]} == {"Di Scorer", "Ed Defender"}
