"""Posted units on /props: together or not, game by game, and who shoots and who passes."""
import pandas as pd
import pytest

import line_units

SKATERS = set(range(1, 10)) | set(range(11, 20))


def _shifts(gid, spells):
    """[(team, player ids, start, end), ...] in the first period."""
    return [{"game_id": gid, "period": 1, "start_seconds": a, "end_seconds": b, "player_id": p, "team_abbrev": t}
            for t, players, a, b in spells for p in players]


def _five_on_five(gid):
    """1-2-3 for ten minutes, 7-8-9 for the rest; both goalies (30, 40) in throughout."""
    return _shifts(gid, [("AAA", [1, 2, 3, 4, 5], 0, 600), ("AAA", [7, 8, 9, 4, 5], 600, 1200), ("AAA", [30], 0, 1200),
                         ("BBB", [11, 12, 13, 14, 15], 0, 1200), ("BBB", [40], 0, 1200)])


def _power_play(gid):
    return _shifts(gid, [("AAA", [1, 2, 3, 4, 5], 0, 600), ("AAA", [30], 0, 600), ("BBB", [11, 12, 13, 14, 15], 0, 480),
                         ("BBB", [11, 12, 14, 15], 480, 600), ("BBB", [40], 0, 600)])


def _unit(*ids):
    return [["LD" if i in (4, 5) else "C", f"P{i}", i] for i in ids]


CHART = {"AAA": {"f1": _unit(1, 2, 3), "f2": _unit(1, 2, 7), "f3": _unit(1, 2, 99), "d1": _unit(4, 5), "pp1": _unit(1, 2, 3, 4, 5), "pp2": _unit(1, 2, 7, 8, 5)}}


def test_a_unit_played_together_only_when_it_shared_the_ice():
    marks = line_units.nights(pd.DataFrame(_five_on_five(1) + _power_play(2)), CHART, SKATERS)
    by = {unit: "".join(games.get(g, " ") for g in (1, 2)) for (_, unit), games in marks.items()}
    assert (by["f1"], by["d1"]) == ("11", "11")
    # 7 never shared a shift with 1 and 2; 99 did not dress.
    assert (by["f2"], by["f3"]) == ("00", "00")
    # No power play in the first game says nothing about the unit; in the second 7 and 8 sat it out.
    assert (by["pp1"], by["pp2"]) == ("-1", "-0")


def test_history_runs_over_the_teams_schedule_and_counts_the_season(monkeypatch):
    ids = range(1, 24)
    logs = pd.DataFrame([{"game_id": g, "date": f"2026-10-{g:02d}", "player_id": p, "team": "AAA", "pos": "D" if p in (4, 5) else "C", "prev": 0,
                          "assists": 1, "pp_goals": 0, "pp_points": 0, "ev_toi": 15.0, "pp_toi": 2.0} for g in ids for p in (1, 2, 3, 4, 5)]
                        + [{"game_id": g, "date": f"2026-10-{g:02d}", "player_id": p, "team": "BBB", "pos": "C", "prev": 0,
                            "assists": 0, "pp_goals": 0, "pp_points": 0, "ev_toi": 15.0, "pp_toi": 2.0} for g in ids for p in (7, 8, 9, *range(11, 16))])
    shots = pd.DataFrame([{"game_id": g, "player_id": p, "strength_state": "5v5"} for g in ids for p in (1, 1, 2, 3)])
    # The NHL has published no shift chart for game 22.
    shifts = pd.DataFrame([r for g in ids if g != 22 for r in _five_on_five(g)])
    monkeypatch.setattr(line_units, "load_shots", lambda: shots)
    monkeypatch.setattr(line_units, "load_shifts", lambda: shifts)
    f1 = line_units.build(CHART, logs)["AAA"]["f1"]
    assert (f1["last"], f1["gp"]) == ("1" * 18 + "-1", 22)
    assert sum(f1["shots"]) == pytest.approx(100, abs=1) and f1["shots"][0] > f1["shots"][1] == f1["shots"][2]
    assert len(set(f1["assists"])) == 1


def test_rates_lean_on_the_league_until_a_skater_has_played():
    logs = pd.DataFrame([{"game_id": 1, "player_id": p, "pos": "C", "assists": a, "pp_goals": 0, "pp_points": 1 if a else 0, "ev_toi": toi, "pp_toi": 0.0}
                         for p, a, toi in ((1, 2, 10.0), (2, 0, 990.0))])
    shots = pd.DataFrame([{"game_id": 1, "player_id": 1, "strength_state": "5v5"}] * 5 + [{"game_id": 1, "player_id": 2, "strength_state": "5v4"}])
    own, league = line_units.rates(logs, shots)
    base = 5 / 1000
    assert league.at["F", "ev_shots"] == pytest.approx(base)
    assert own.at[1, "ev_shots"] == pytest.approx((5 + line_units.PAD["ev"] * base) / (10 + line_units.PAD["ev"]))
    # One of his two assists came on the power play.
    assert own.at[1, "ev_assists"] == pytest.approx((1 + line_units.PAD["ev"] / 1000) / (10 + line_units.PAD["ev"]))


def test_a_member_without_a_log_counts_as_average_for_his_position():
    own = pd.DataFrame({"ev_shots": [0.6, 0.3]}, index=[1, 2])
    league = pd.DataFrame({"ev_shots": [0.1, 0.05]}, index=["F", "D"])
    assert line_units.split([["LW", "A", 1], ["C", "B", 2], ["RW", "New", None]], "ev_shots", own, league) == [60, 30, 10]
