"""
fetch_skater_games.py — one row per skater per game, for the props and milestones pages.

Sources, for each finished regular-season game:
  * boxscore (api-web): ice time, goals, assists, shots, power-play goals, hits
    and shots he blocked (``blocks``)
  * play-by-play (api-web): his missed and blocked shot attempts (``missed``,
    ``blocked``), power-play points, game-winning goals, faceoff wins, penalties
    drawn and taken
  * the shift chart in nhl_season_*_shifts.csv (fetch_shifts.py): even-strength,
    power-play and shorthanded minutes, from who is on the ice each second.
    Empty until the game's chart is complete.
A pulled goalie's extra skater never makes a power play.

These replace the NHL stats API reports, closed in December 2026.  Against the
report's own rows for 547 games of 2026-27 the counts are equal for over 99% of
player-games and the ice-time splits are 0.3 to 1 second off on average.

Output: pipeline/nhl_season_<yyyy>_<yyyy>_skater_games.csv.  Each full run adds
the games it lacks, reads the last RECHECK_DAYS again (stat corrections) and
retries games with an empty column (no complete shift chart yet).  Seasons before
2026-27 have no gwg, hits, blocks and fow.

Columns: game_id, date, player_id, name, team, opp, home, pos, toi (minutes),
goals, assists, points, shots, pp_goals, pp_points, attempts, missed, blocked,
ev_toi, pp_toi, sh_toi (minutes), pen_drawn, pen_taken, gwg, hits, blocks, fow
"""
from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import numpy as np
import pandas as pd

from fetch_shifts import coverage_by_game, is_complete, time_to_seconds
from http_utils import HttpError, get_json
from io_utils import atomic_write_csv
from paths import pipeline_path
from season import REGULAR_SEASON, START_YEAR, read_season_csv, season_file, today_local

GAME_URL = "https://api-web.nhle.com/v1/gamecenter/{}/{}"
RECHECK_DAYS = 2
THREADS = 4
PERIOD_S = 1200
COLUMNS = ["game_id", "date", "player_id", "name", "team", "opp", "home", "pos", "toi",
           "goals", "assists", "points", "shots", "pp_goals", "pp_points",
           "attempts", "missed", "blocked", "ev_toi", "pp_toi", "sh_toi", "pen_drawn", "pen_taken",
           "gwg", "hits", "blocks", "fow"]


def games_file(start_year=START_YEAR):
    return pipeline_path(season_file("skater_games", start_year))


def _minutes(seconds) -> float:
    return round(int(seconds) / 60, 2)


def _on_power_play(situation_code, home: bool) -> bool:
    """Has this side more skaters?  situationCode: away goalie, away skaters, home skaters, home goalie."""
    ag, a, h, hg = (int(c) for c in str(situation_code))
    lead = (h - (hg == 0)) - (a - (ag == 0))
    return lead > 0 if home else lead < 0


def strength_minutes(shifts: pd.DataFrame, is_home: dict, goalies: set) -> dict:
    """{skater: (even, power-play, shorthanded) minutes} of one game.  ``shifts`` has player_id and
    start / end in game seconds; ``is_home`` maps every player who dressed to his side."""
    length = int(shifts["end"].max())
    ice = {}
    for player, start, end in shifts[["player_id", "start", "end"]].itertuples(index=False, name=None):
        if player in is_home:
            ice.setdefault(int(player), np.zeros(length, bool))[int(start):int(end)] = True
    lead = np.zeros(length, int)                  # home skaters minus away skaters, extra attackers left out
    for home, sign in ((True, 1), (False, -1)):
        side = [p for p in ice if is_home[p] is home]
        in_net = np.any([ice[p] for p in side if p in goalies] or [np.zeros(length, bool)], axis=0)
        lead += sign * (sum(ice[p].astype(int) for p in side if p not in goalies) - ~in_net)
    out = {}
    for p, on in ice.items():
        if p not in goalies:
            mine = lead if is_home[p] else -lead
            out[p] = tuple(_minutes((on & at).sum()) for at in (mine == 0, mine > 0, mine < 0))
    return out


def game_rows(pbp: dict, box: dict, shifts: pd.DataFrame | None) -> list[dict]:
    """COLUMNS rows of every skater who played (``shifts`` None: no complete chart, splits empty)."""
    roster = {s["playerId"]: s for s in pbp["rosterSpots"]}
    teams = {"homeTeam": box["homeTeam"], "awayTeam": box["awayTeam"]}
    rows, is_home, goalies = {}, {}, set()
    for side, opp in (("homeTeam", "awayTeam"), ("awayTeam", "homeTeam")):
        stats = box["playerByGameStats"][side]
        goalies |= {g["playerId"] for g in stats["goalies"]}
        is_home |= {p["playerId"]: side == "homeTeam" for group in stats.values() for p in group}
        for p in stats["forwards"] + stats["defense"]:
            seconds = time_to_seconds(p["toi"])
            if not seconds:
                continue
            who = roster[p["playerId"]]
            rows[p["playerId"]] = {
                "game_id": box["id"], "date": box["gameDate"], "player_id": p["playerId"],
                "name": f"{who['firstName']['default']} {who['lastName']['default']}",
                "team": teams[side]["abbrev"], "opp": teams[opp]["abbrev"], "home": int(side == "homeTeam"),
                "pos": who["positionCode"], "toi": _minutes(seconds), "goals": p["goals"], "assists": p["assists"],
                "points": p["points"], "shots": p["sog"], "pp_goals": p["powerPlayGoals"], "pp_points": 0,
                "attempts": 0, "missed": 0, "blocked": 0, "ev_toi": np.nan, "pp_toi": np.nan, "sh_toi": np.nan,
                "pen_drawn": 0, "pen_taken": 0, "gwg": 0, "hits": p["hits"], "blocks": p["blockedShots"], "fow": 0}

    def count(player, column):
        if player in rows:
            rows[player][column] += 1

    scorers = {t["id"]: [] for t in teams.values()}
    for play in pbp["plays"]:
        kind, d = play["typeDescKey"], play.get("details") or {}
        if play["periodDescriptor"]["periodType"] == "SO":
            continue
        if kind in ("shot-on-goal", "goal", "missed-shot", "blocked-shot"):
            shooter = d.get("scoringPlayerId") or d.get("shootingPlayerId")
            count(shooter, "attempts")
            if kind in ("missed-shot", "blocked-shot"):
                count(shooter, kind.split("-")[0])
        if kind == "goal":
            scorers[d["eventOwnerTeamId"]].append(d["scoringPlayerId"])
            if _on_power_play(play["situationCode"], d["eventOwnerTeamId"] == teams["homeTeam"]["id"]):
                for role in ("scoringPlayerId", "assist1PlayerId", "assist2PlayerId"):
                    count(d.get(role), "pp_points")
        if kind == "faceoff":
            count(d.get("winningPlayerId"), "fow")
        if kind == "penalty":
            count(d.get("drawnByPlayerId"), "pen_drawn")
            count(d.get("committedByPlayerId"), "pen_taken")
    # The game-winner is the winner's first goal past the loser's total; a shootout has none.
    lost, won = sorted(scorers.values(), key=len)
    if len(won) > len(lost):
        count(won[len(lost)], "gwg")
    if shifts is not None:
        for player, split in strength_minutes(shifts, is_home, goalies).items():
            if player in rows:
                rows[player].update(zip(("ev_toi", "pp_toi", "sh_toi"), split))
    return list(rows.values())


def complete_shifts(games) -> dict:
    """{game_id: shifts in game seconds} for the ``games`` whose stored chart is complete."""
    path = pipeline_path(season_file("shifts"))
    if not os.path.exists(path):
        return {}
    s = pd.read_csv(path)
    s = s[s["game_id"].isin(games)]
    done = {g for g, share in coverage_by_game(s).items() if is_complete(share)}
    done -= set(s.loc[s["player_id"].isna(), "game_id"])
    before = (s["period"] - 1) * PERIOD_S
    s = s.assign(start=before + s["start_seconds"], end=before + s["end_seconds"])
    return {g: part for g, part in s.groupby("game_id") if g in done}


def _read(game_id, shifts) -> list[dict]:
    """A game's rows, [] when its pages cannot be read (it is retried on the next run)."""
    try:
        pbp, box = (get_json(GAME_URL.format(game_id, page), ua="plain") for page in ("play-by-play", "boxscore"))
        return game_rows(pbp, box, shifts)
    except (HttpError, KeyError, TypeError, ValueError) as e:
        print(f"  [WARN] skater games {game_id}: {type(e).__name__} {e}")
        return []


def main(today: date | None = None):
    path = games_file()
    old = (pd.read_csv(path, float_precision="round_trip") if os.path.exists(path)
           else pd.DataFrame()).reindex(columns=COLUMNS)
    games = read_season_csv("gamestats", path=pipeline_path(season_file("gamestats")), game_types=(REGULAR_SEASON,))
    if games.empty:
        return {"status": "skip", "rows_written": 0, "reason": "no games this season yet"}
    recent = str((today or today_local()) - timedelta(days=RECHECK_DAYS))
    dates = games.drop_duplicates("game_id").set_index("game_id")["game_date"].astype(str)
    whole = set(old["game_id"]) - set(old.loc[old.isna().any(axis=1), "game_id"])
    todo = [int(g) for g, d in dates.items() if d >= recent or g not in whole]
    charts = complete_shifts(todo)
    with ThreadPoolExecutor(THREADS) as ex:
        new = pd.DataFrame([row for rows in ex.map(lambda g: _read(g, charts.get(g)), todo) for row in rows],
                           columns=COLUMNS)
    # One spelling per player: the lineup and sportsbook names are matched to it.
    known = old.drop_duplicates("player_id", keep="last").set_index("player_id")["name"]
    new["name"] = new["player_id"].map(known).fillna(new["name"])
    kept = old[~old["game_id"].isin(new["game_id"])]
    df = pd.concat([f for f in (kept, new) if len(f)] or [old], ignore_index=True)
    df = df.sort_values(["date", "game_id", "player_id"])[COLUMNS]
    if not atomic_write_csv(path, df, min_rows=int(len(old) * 0.95), label="skater_games"):
        return {"status": "fail", "rows_written": 0, "reason": f"{len(df)} rows built, {len(old)} stored"}
    missing = len(set(dates.index) - set(df["game_id"]))
    print(f"  skater games: {len(todo)} games read, {df['game_id'].nunique()} stored ({len(df)} rows), {missing} missing, "
          f"{len(set(new['game_id']) - set(charts))} without a complete shift chart")
    return {"status": "fail" if missing else "ok", "rows_written": len(new),
            "reason": f"{missing} finished games have no skater rows" if missing else ""}


if __name__ == "__main__":
    print(main())
