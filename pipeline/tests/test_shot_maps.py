"""Shot maps count what the NHL counts: the recorded goalie's shots, no own goals, no empty nets."""
import json
import os
import shutil

import pandas as pd

import goalie_shots
from paths import public_path

STARTER, RELIEVER, SHOOTER = 8470001, 8470002, 8480001
SAVE, GOAL, MISS = 506, 505, 507


def _shot(event, kind, goalie, shot_type="wrist", state="5v5"):
    return {"game_id": 2030020001, "event_id": event, "time_seconds": event, "period": 1, "team_id": 1,
            "player_id": SHOOTER, "shot_type": shot_type, "x": 80, "y": 0, "distance": 9.0, "angle": 0.0,
            "strength_state": state, "score_differential": 0, "is_goal": int(kind == GOAL), "event_type": kind,
            "time_since_last_event": 9, "last_event_type": "hit", "xG": 0.1, "goalie_id": goalie}


def test_maps_follow_the_recorded_goalie(tmp_path, monkeypatch):
    monkeypatch.setattr(goalie_shots, "pipeline_path", lambda *p: os.path.join(tmp_path, *p))
    monkeypatch.setattr(goalie_shots, "public_path", lambda *p: os.path.join(tmp_path, *p))
    shutil.copy(public_path("nhl_teams.csv"), tmp_path)
    monkeypatch.setattr(goalie_shots, "START_YEAR", 2030)
    pd.DataFrame([
        _shot(1, SAVE, STARTER), _shot(2, GOAL, STARTER), _shot(3, SAVE, RELIEVER), _shot(4, MISS, RELIEVER),
        _shot(5, SAVE, STARTER),                      # back in net: only the recorded goalie tells
        _shot(6, GOAL, STARTER, shot_type="Unknown"),  # own goal: a goal against, no shot on goal
        _shot(7, GOAL, None, state="EmptyNet"),
    ]).to_csv(tmp_path / goalie_shots.season_file("shots", 2030), index=False)

    goalie_shots.main([])

    def counts(kind, pid):
        shots = json.loads((tmp_path / kind / "20302031" / f"{pid}.json").read_text())["shots"]
        return {"shots": len(shots), "goals": sum(s[4] for s in shots), "on_goal": sum(s[5] for s in shots)}

    assert counts("goalie_shots", STARTER) == {"shots": 4, "goals": 2, "on_goal": 3}
    assert counts("goalie_shots", RELIEVER) == {"shots": 2, "goals": 0, "on_goal": 1}
    assert counts("skater_shots", SHOOTER) == {"shots": 7, "goals": 3, "on_goal": 5}
