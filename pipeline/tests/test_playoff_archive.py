"""The playoff page builds itself: when a series and a game appear, which files a run writes, what a silent NHL changes.
And every goalie gets his own line: a pulled starter, his reliever, own goals, empty nets, accents."""
import json
import os
import shutil
from datetime import date, timedelta

import pandas as pd
import pytest

import build_playoff_archive as archive
import refresh_pipeline as refresh
from http_utils import HttpError
from paths import public_path

GAME = 2030030111
STARTER, RELIEVER, VISITOR, BACKUP, SCORER, DEFENDER = 8470001, 8470002, 8470003, 8470004, 8480001, 8480002
BOS, MTL = 6, 8
SAVE, GOAL, MISS = 506, 505, 507


def _shots(game=GAME):
    rows = [
        (SAVE, MTL, SCORER, STARTER, "wrist"), (GOAL, MTL, SCORER, STARTER, "wrist"), (GOAL, MTL, SCORER, STARTER, "snap"),
        (SAVE, MTL, SCORER, RELIEVER, "wrist"), (MISS, MTL, SCORER, RELIEVER, "wrist"),
        (GOAL, MTL, SCORER, RELIEVER, "Unknown"),  # own goal: a goal against, no shot on goal
        (GOAL, MTL, SCORER, None, "wrist"),        # empty net: on nobody
        (SAVE, BOS, DEFENDER, VISITOR, "slap"),
    ]
    return pd.DataFrame([{
        "game_id": game, "event_id": i, "time_seconds": 100 * i, "period": 1 if goalie == STARTER else 3, "team_id": team,
        "player_id": player, "shot_type": kind, "x": 80, "y": 0, "distance": 9.0, "angle": 0.0,
        "strength_state": "5v5" if goalie else "EmptyNet", "is_goal": int(event == GOAL), "event_type": event,
        "xG": 0.25, "xG_flurry_adj": 0.25, "goalie_id": goalie,
    } for i, (event, team, player, goalie, kind) in enumerate(rows, 1)])


def _shifts(game=GAME):
    on = [(STARTER, "Al Starter", BOS, "BOS", [1]), (RELIEVER, "Bo Reliever", BOS, "BOS", [2, 3]),
          (VISITOR, "Cy VisÃ®tor", MTL, "MTL", [1, 2, 3]), (SCORER, "Di Scorer", MTL, "MTL", [1, 2, 3]),
          (DEFENDER, "Ed Defender", BOS, "BOS", [1, 2, 3])]
    return pd.DataFrame([{"game_id": game, "period": p, "start_seconds": 0, "end_seconds": 1200, "player_id": pid,
                          "player_name": name, "team_id": team, "team_abbrev": tri}
                         for pid, name, team, tri, periods in on for p in periods])


def _game(n, home=None, away=None, state="OFF", letter=1):
    """Game n of a series, BOS at home to MTL, every other day from April 20."""
    day = date(2031, 4, 20) + timedelta(days=2 * (n - 1))
    return {"id": 2030030100 + 10 * letter + n, "gameNumber": n, "gameState": state, "startTimeUTC": f"{day}T23:00:00Z",
            "homeTeam": {"abbrev": "BOS", "score": home}, "awayTeam": {"abbrev": "MTL", "score": away},
            "gameOutcome": {"lastPeriodType": "REG"}}


class Nhl:
    """The NHL's answers. ``series``: letter -> (round, top, bottom, games); ``down``, ``blank``: what gets no or an empty answer."""

    def __init__(self):
        self.series, self.down, self.blank, self.asked = {"A": (1, "BOS", "MTL", [_game(1, 0, 4)])}, (), (), []

    def __call__(self, path):
        def goalie(pid, toi):
            return {"playerId": pid, "position": "G", "name": {"default": "X. Short"}, "toi": toi}
        self.asked.append(path)
        if any(part in path for part in self.down):
            raise HttpError(path, 503)
        if any(part in path for part in self.blank):
            return {}
        if path.startswith("playoff-bracket/"):
            return {"series": [{"seriesLetter": letter, "playoffRound": rnd, "topSeedTeam": {"abbrev": top}, "bottomSeedTeam": {"abbrev": bottom}}
                               for letter, (rnd, top, bottom, _) in self.series.items()]}
        if path.startswith("schedule/playoff-series/"):
            return {"topSeedTeam": {"conference": {"abbrev": "E"}}, "games": self.series[path[-1].upper()][3]}
        if path.endswith("/boxscore"):
            return {"playerByGameStats": {
                "homeTeam": {"defense": [{"playerId": DEFENDER, "position": "D"}], "goalies": [goalie(STARTER, "19:50"), goalie(RELIEVER, "38:10")]},
                "awayTeam": {"forwards": [{"playerId": SCORER, "position": "C"}], "goalies": [goalie(BACKUP, "00:00"), goalie(VISITOR, "60:00")]}}}
        return {"plays": [{"eventId": 1, "timeInPeriod": "00:00", "periodDescriptor": {"number": 1}}]}


@pytest.fixture
def nhl(monkeypatch):
    answers = Nhl()
    monkeypatch.setattr(archive, "nhl", answers)
    return answers


@pytest.fixture
def page(tmp_path, monkeypatch, nhl):
    """The page's folder, with shots and shifts for the first seven games of series A."""
    shutil.copy(public_path("nhl_teams.csv"), tmp_path)
    monkeypatch.setattr(archive, "PIPELINE_DIR", str(tmp_path))
    monkeypatch.setattr(archive, "PUBLIC_DATA_DIR", str(tmp_path))
    for kind, rows in (("shots", _shots), ("shifts", _shifts)):
        pd.concat(rows(GAME + i) for i in range(7)).to_csv(tmp_path / archive.season.season_file(kind, 2030), index=False)
    return tmp_path / "playoffs" / "2031"


def _build(**kw):
    return archive.build("20302031", **kw)


def _read(page, name="summary"):
    return json.loads((page / f"{name}.json").read_text())


def _files(page):
    return {f.name: f.read_bytes() for f in page.glob("*")}


def test_waits_until_a_series_is_real(page, nhl):
    nhl.series = {"A": (1, "BOS", "MTL", []), "B": (1, "TBL", "OTT", [])}       # all season: today's guess, no games
    assert _build()["status"] == "skip" and not page.exists()
    nhl.series = {"A": (1, "BOS", "MTL", [_game(1, state="FUT")]), "B": (1, "TBL", "OTT", []),
                  "I": (2, "CAR", "TBD", []), "J": (2, "NYR", "WSH", [])}       # one side known; both known, no dates yet
    assert _build()["status"] == "ok"
    assert [(s["letter"], s["status"], len(s["games"])) for s in _read(page)["series"]] == [("A", "scheduled", 1), ("J", "scheduled", 0)]


@pytest.mark.parametrize("scores, listed, status, winner", [
    ([], [1, 2, 3, 4], "scheduled", None),                                      # nobody can win in three
    ([(3, 1), (0, 2), (4, 1)], [1, 2, 3, 4, 5], "in_progress", None),           # 2-1: a fifth game is certain
    ([(3, 1), (0, 2), (4, 1), (1, 2), (3, 0), (2, 5)], [1, 2, 3, 4, 5, 6, 7], "in_progress", None),
    ([(3, 1), (2, 1), (4, 1), (5, 2)], [1, 2, 3, 4], "final", "BOS"),
])
def test_lists_only_games_that_will_be_played(page, nhl, scores, listed, status, winner):
    on = len(scores) + 1                                                        # the next game is on right now
    games = [_game(n, *scores[n - 1]) if n < on else _game(n, 1, 0, "LIVE") if n == on and not winner else _game(n, state="FUT") for n in range(1, 8)]
    nhl.series["A"] = (1, "BOS", "MTL", games)
    _build()
    series, = _read(page)["series"]
    assert [g["n"] for g in series["games"]] == listed and (series["status"], series["winner"]) == (status, winner)
    assert (series["topWins"], series["bottomWins"]) == (sum(h > a for h, a in scores), sum(h < a for h, a in scores))
    for g in series["games"]:                                                   # an hour-old running score helps nobody
        assert (g["state"], g["home_score"], g["away_score"]) == (("final", *scores[g["n"] - 1]) if g["n"] < on else ("scheduled", None, None))


def test_a_run_reads_only_the_games_it_must(page, nhl):
    def read(**kw):
        nhl.asked.clear()
        assert _build(**kw)["status"] == "ok"
        return sorted(int(p.split("/")[1]) - GAME + 1 for p in nhl.asked if p.endswith("/boxscore"))
    nhl.series["A"] = (1, "BOS", "MTL", [_game(n, 3, 1 + n) for n in (1, 2, 3)])       # April 20, 22, 24
    assert read(since="2031-04-23") == [1, 2, 3]                                       # none has its file yet
    before = _files(page)
    assert read(since=None) == [] and _files(page) == before                           # an hourly run, nothing new
    assert read(since="2031-04-22") == [2, 3] and _files(page) == before               # a full run: the days still corrected
    nhl.series["A"] = (4, "BOS", "MTL", [_game(n, 1, 3) for n in (1, 2, 3, 4)])        # the Cup is won
    assert read(since=None) == [4]
    assert read(since="2031-04-26") == [1, 2, 3, 4]


def test_a_silent_nhl_takes_nothing_off_the_page(page, nhl):
    nhl.series["A"] = (1, "BOS", "MTL", [_game(1, 3, 1), _game(2, 0, 2)])
    _build()
    before = _files(page)
    for nhl.down in (("playoff-bracket",), ("playoff-series",)):
        with pytest.raises(HttpError):
            _build()
        assert _files(page) == before
    nhl.series["A"][3].append(_game(3, 4, 0))
    nhl.down, nhl.blank = (f"{GAME}/play-by-play",), (f"{GAME + 1}/boxscore",)           # two games of three
    res = _build()
    assert (res["status"], res["rows_written"]) == ("fail", 1) and res["reason"].endswith(f"no NHL answer for {GAME}, {GAME + 1}")
    assert {name: _files(page)[name] for name in before if name != "summary.json"} == {k: v for k, v in before.items() if k != "summary.json"}
    assert [g["analysis"] for g in _read(page)["series"][0]["games"]] == [True, True, True]
    nhl.series["A"][3].extend(_game(n, 1, 2) for n in (4, 5, 6))
    nhl.down = ("boxscore",)                                                           # every game: do not try them all
    nhl.asked.clear()
    assert _build()["status"] == "fail"
    assert sum(p.endswith("/boxscore") for p in nhl.asked) == archive.MAX_UNANSWERED


@pytest.mark.parametrize("mode, since", [("full", "2031-04-17"), ("lite", None)])
def test_every_run_of_the_playoffs_updates_the_page(monkeypatch, mode, since):
    class Runner(dict):
        def run(self, name, fn, *args, **kw):
            self[name] = args, kw

        def skip(self, name, reason):
            self[name] = reason
    monkeypatch.setattr(refresh, "recheck_since", lambda: date(2031, 4, 17))
    for playoffs in (True, False):
        monkeypatch.setattr(refresh, "season_phase", lambda: {"playoffs": playoffs})
        refresh.pregame_stages(stages := Runner(), {}, mode)
        if playoffs:
            args, kw = stages["playoff_page"]
            assert args == ("build_playoff_archive", "build", refresh.SEASON_ID) and kw["since"] == since
        else:
            assert stages["playoff_page"] == "not in the playoffs"


def test_the_workflow_commits_the_page():
    with open(os.path.join(refresh.PIPELINE_DIR, "..", ".github", "workflows", "update_data.yml"), encoding="utf-8") as f:
        assert "add public/data/playoffs/*/*.json" in f.read()


def _line(g):
    return g["name"], g["teamTriCode"], g["toiSeconds"], g["shotsAgainst"], g["saves"], g["goalsAgainst"], g["xGA"], g["gsax"], g["savePct"]


def test_every_goalie_gets_his_own_shots(page):
    _build()
    summary, game = _read(page), _read(page, GAME)
    assert [_line(g) for g in game["goalies"]] == [
        ("Bo Reliever", "BOS", 2290, 1, 1, 1, 0.75, -0.25, 1.0),
        ("Al Starter", "BOS", 1190, 3, 1, 2, 0.75, -1.25, 0.333),
        ("Cy Visîtor", "MTL", 3600, 1, 1, 0, 0.25, 0.25, 1.0),
    ]
    assert [(p["name"], p["goals"], p["shots"], p["attempts"]) for p in game["players"]] == [("Di Scorer", 4, 5, 7), ("Ed Defender", 0, 1, 1)]
    assert [(g["playerId"], g["gp"], g["gsax"], g["svPct"]) for g in summary["leaders"]["goalies"]] == [
        (str(VISITOR), 1, 0.25, 1.0), (str(RELIEVER), 1, -0.25, 1.0), (str(STARTER), 1, -1.25, 0.333)]
