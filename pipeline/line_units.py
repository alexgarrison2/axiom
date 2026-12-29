"""
line_units.py — how long each posted unit has been together and who shoots and
who passes on it (the lineup on /props, written into props_detail.json).

For every line, pair and power-play unit on a team's posted chart:

    last     one mark per team game over the last 20 this season, oldest first:
             "1" they played as a unit, "0" they did not, "-" nothing to go by
             (no power play that night, or no shift chart)
    gp       games they have played as a unit this season
    shots    how the unit's shots split between its members, in %
    assists  how its assists split

They played as a unit when all of them were on the ice together for at least
half the time of the member who had the least: 5v5 time for a line or a pair,
power-play time for a power-play unit.  Nothing sits near the bar: a posted trio
shares either most of its 5v5 time (over 70%) or next to none (under 10%).

The splits are read off each member's own rate in that game state (unblocked
attempts and assists per minute, this season and last), not off the shots the
unit took together.  Most units are a few games old, and on the 64 forward lines
with 6+ games together in 2026-27 the members' own rates called the split of
the games that followed to about 5 points from the first game on; the split so
far missed by 11 points after 3 games and was still behind after 8.
"""
from __future__ import annotations

import os

import numpy as np
import pandas as pd

from paths import pipeline_path
from season import PREV_START_YEAR, START_YEAR, season_file

WINDOW = 20
PERIOD = 1200
# Minutes at the league rate for his position mixed into a skater's own, so a call-up's first
# games do not read as 0% or 90% (picked on 2025-26 rates against 2026-27).
PAD = {"ev": 200.0, "pp": 100.0}


def load_shots() -> pd.DataFrame:
    """Every unblocked attempt of this season and last: game, shooter, strength."""
    paths = [pipeline_path(season_file("shots", y)) for y in (PREV_START_YEAR, START_YEAR)]
    frames = [pd.read_csv(p, usecols=["game_id", "player_id", "strength_state"]) for p in paths if os.path.exists(p)]
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame(columns=["game_id", "player_id", "strength_state"])


def load_shifts() -> pd.DataFrame:
    path = pipeline_path(season_file("shifts"))
    cols = ["game_id", "period", "start_seconds", "end_seconds", "player_id", "team_abbrev"]
    return pd.read_csv(path, usecols=cols) if os.path.exists(path) else pd.DataFrame(columns=cols)


def rates(logs: pd.DataFrame, shots: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """(per skater, per position group): shots and assists per minute at even strength and on the
    power play, columns ev_shots, ev_assists, pp_shots, pp_assists."""
    games = logs[logs["game_id"].isin(set(shots["game_id"]))]
    num = games[["assists", "pp_goals", "pp_points", "ev_toi", "pp_toi"]].apply(pd.to_numeric, errors="coerce").fillna(0.0)
    pp_assists = (num["pp_points"] - num["pp_goals"]).clip(lower=0)
    t = pd.DataFrame({"player_id": games["player_id"], "group": np.where(games["pos"] == "D", "D", "F"),
                      "ev_min": num["ev_toi"], "pp_min": num["pp_toi"],
                      "ev_assists": num["assists"] - pp_assists, "pp_assists": pp_assists})
    t = t.groupby("player_id").agg({"group": "last", **{c: "sum" for c in t.columns[2:]}})
    # "5v4" is written from the shooter's side; an extra attacker (6v5) is neither state.
    men = shots["strength_state"].astype(str).str.extract(r"^(\d)v(\d)$").astype(float)
    for state, mask in (("ev", men[0] == men[1]), ("pp", (men[0] > men[1]) & (men[0] <= 5))):
        t[f"{state}_shots"] = shots[mask].groupby("player_id").size().reindex(t.index).fillna(0.0)
    total = t.groupby("group").sum()
    cols = [f"{s}_{c}" for s in PAD for c in ("shots", "assists")]
    league = pd.DataFrame({c: total[c] / total[f"{c[:2]}_min"].clip(lower=1.0) for c in cols})
    own = pd.DataFrame({c: (t[c] + PAD[c[:2]] * t["group"].map(league[c])) / (t[f"{c[:2]}_min"] + PAD[c[:2]]) for c in cols})
    return own, league


def split(rows: list, col: str, own: pd.DataFrame, league: pd.DataFrame) -> list[int]:
    """Each member's part of the unit's shots or assists in %; one without a game on record counts as average."""
    vals = [own.at[pid, col] if pid in own.index else league.at["D" if slot in ("LD", "RD", "D") else "F", col]
            for slot, _, pid in rows]
    total = sum(vals)
    return [round(100 * v / total) if total else 0 for v in vals]


def on_ice(shifts: pd.DataFrame) -> tuple[dict, np.ndarray]:
    """One game's shifts as ({player id: row}, rows x seconds): who was on in each second."""
    ids, row = np.unique(shifts["player_id"].to_numpy(dtype=np.int64), return_inverse=True)
    base = (shifts["period"].to_numpy(dtype=int) - 1) * PERIOD
    end = base + shifts["end_seconds"].to_numpy(dtype=int)
    change = np.zeros((len(ids), int(end.max()) + 1), dtype=np.int16)
    np.add.at(change, (row, base + shifts["start_seconds"].to_numpy(dtype=int)), 1)
    np.add.at(change, (row, end), -1)
    return {int(p): i for i, p in enumerate(ids)}, change.cumsum(axis=1)[:, :-1] > 0


def nights(shifts: pd.DataFrame, chart: dict, skaters: set) -> dict:
    """{(team, unit): {game_id: mark}} over the games the shift charts cover."""
    out: dict = {}
    for gid, game in shifts.groupby("game_id"):
        at, on = on_ice(game)
        team_of = dict(zip(game["player_id"].astype(int), game["team_abbrev"]))
        teams = list(dict.fromkeys(team_of.values()))
        if len(teams) != 2:
            continue
        men, net = {}, {}
        for t in teams:
            mine = [(i, p in skaters) for p, i in at.items() if team_of[p] == t]
            men[t] = on[[i for i, sk in mine if sk]].sum(axis=0)
            net[t] = on[[i for i, sk in mine if not sk]].any(axis=0)
        both_in = net[teams[0]] & net[teams[1]]
        for t, opp in (teams, teams[::-1]):
            state = {"ev": both_in & (men[t] == 5) & (men[opp] == 5), "pp": both_in & (men[t] > men[opp])}
            for unit, rows in chart.get(t, {}).items():
                live = state["pp" if unit.startswith("pp") else "ev"]
                who = [at.get(pid) if team_of.get(pid) == t else None for _, _, pid in rows]
                dressed = on[[i for i in who if i is not None]] & live
                if not dressed.any():
                    mark = "0" if None in who and live.any() else "-"
                else:
                    least = dressed.sum(axis=1).min()
                    mark = "1" if None not in who and least and 2 * dressed.all(axis=0).sum() >= least else "0"
                out.setdefault((t, unit), {})[int(gid)] = mark
    return out


def build(chart: dict, logs: pd.DataFrame) -> dict:
    """{team: {unit: {last, gp, shots, assists}}} for the posted chart ({team: {unit: [[slot, name, id], ...]}}),
    the split lists in the chart's order."""
    own, league = rates(logs, load_shots())
    marks = nights(load_shifts(), chart, set(logs["player_id"]))
    current = logs[logs["prev"] == 0].sort_values(["date", "game_id"])
    schedule = {team: list(dict.fromkeys(part["game_id"])) for team, part in current.groupby("team")}
    out: dict = {}
    for team, units in chart.items():
        for unit, rows in units.items():
            if len(rows) < 2:
                continue
            state = "pp" if unit.startswith("pp") else "ev"
            mine = marks.get((team, unit), {})
            out.setdefault(team, {})[unit] = {
                "last": "".join(mine.get(int(g), "-") for g in schedule.get(team, [])[-WINDOW:]),
                "gp": sum(m == "1" for m in mine.values()),
                "shots": split(rows, f"{state}_shots", own, league),
                "assists": split(rows, f"{state}_assists", own, league),
            }
    return out
