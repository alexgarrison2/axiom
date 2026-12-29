"""
backfill_player_stats.py — one row per dressed player per game, from the NHL box score.

The team pages, the Players page, goalie records and the milestones read it.  Every
run adds the games it lacks.  The NHL corrects scorers, shots, ice time and goalie
decisions after the final horn, so a full run also reads again the games since
season.recheck_since() and any older game that still has no winning goalie.  After
that a game's box score and its team rows (scrape_games.py, counted from the
play-by-play) must give the same shots and saves; the stage fails while one does not.

Output: public/data/nhl_season_<yyyy>_<yyyy>_player_stats.csv.  Delete it and run this
script to read the whole season again (2 games a second).
"""
from __future__ import annotations

import os
from datetime import date

import pandas as pd

from bu.lake.ratelimit import RateLimiter
from http_utils import try_get_json
from io_utils import atomic_write_csv
from paths import pipeline_path, public_path
from season import read_season_csv, recheck_since, season_file

BOX_URL = "https://api-web.nhle.com/v1/gamecenter/{}/boxscore"


def get_boxscore(game_id):
    """The game's box score, None when it cannot be read."""
    return try_get_json(BOX_URL.format(game_id), ua="plain")


def parse_boxscore(game_id, boxscore):
    """Parse boxscore JSON into flat list of player stats."""
    rows = []
    if not boxscore or "playerByGameStats" not in boxscore:
        return rows

    game_date = boxscore.get("gameDate")
    
    # Process both teams (Home and Away)
    for team_type in ["homeTeam", "awayTeam"]:
        team_data = boxscore.get(team_type, {})
        team_abbr = team_data.get("abbrev")
        team_id = team_data.get("id")
        
        # Process Skaters (Forwards + Defense)
        for category in ["forwards", "defense"]:
            for player in boxscore.get("playerByGameStats", {}).get(team_type, {}).get(category, []):
                # Basic info
                p_id = player.get("playerId")
                name = player.get("name", {}).get("default")
                number = player.get("sweaterNumber")
                position = player.get("position") 
                
                # Stats
                goals = player.get("goals", 0)
                assists = player.get("assists", 0)
                points = player.get("points", 0)
                plus_minus = player.get("plusMinus", 0)
                toi = player.get("toi", "00:00")
                shots = player.get("sog", 0)
                hits = player.get("hits", 0)
                blocked_shots = player.get("blockedShots", 0)
                pim = player.get("pim", 0)
                pp_goals = player.get("powerPlayGoals", 0)
                sh_goals = player.get("shorthandedGoals", 0)
                
                row = {
                    "game_id": game_id,
                    "date": game_date,
                    "team": team_abbr,
                    "team_id": team_id,
                    "player_id": p_id,
                    "name": name,
                    "number": number,
                    "position": position,
                    "goals": goals,
                    "assists": assists,
                    "points": points,
                    "plus_minus": plus_minus,
                    "toi": toi,
                    "shots": shots,
                    "hits": hits,
                    "blocked_shots": blocked_shots,
                    "pim": pim,
                    "pp_goals": pp_goals,
                    "sh_goals": sh_goals,
                    "is_goalie": 0
                }
                rows.append(row)

        # Process Goalies
        for goalie in boxscore.get("playerByGameStats", {}).get(team_type, {}).get("goalies", []):
             p_id = goalie.get("playerId")
             name = goalie.get("name", {}).get("default")
             number = goalie.get("sweaterNumber")
             position = "G"
             
             # Goalie Stats
             toi = goalie.get("toi", "00:00")
             shots_against = goalie.get("shotsAgainst", 0)
             saves = goalie.get("saves", 0)
             goals_against = goalie.get("goalsAgainst", 0)
             save_pct = goalie.get("savePctg", 0.0)
             decision = goalie.get("decision", "ND") # W, L, OT, or undefined
             
             row = {
                "game_id": game_id,
                "date": game_date,
                "team": team_abbr,
                "team_id": team_id,
                "player_id": p_id,
                "name": name,
                "number": number,
                "position": position,
                "goals": 0, # Usually 0 for goalies
                "assists": goalie.get("assists", 0), # Goalies can get assists
                "points": goalie.get("points", 0),
                "plus_minus": 0,
                "toi": toi,
                "shots": 0, 
                "hits": 0,
                "blocked_shots": 0,
                "pim": goalie.get("pim", 0),
                "pp_goals": 0,
                "sh_goals": 0,
                "is_goalie": 1,
                "shots_against": shots_against,
                "saves": saves,
                "goals_against": goals_against,
                "save_pct": save_pct,
                "decision": decision
             }
             rows.append(row)
             
    return rows


def undecided(df: pd.DataFrame) -> pd.DataFrame:
    """The rows of games without a winning goalie."""
    return df[~df["game_id"].isin(df.loc[df["decision"] == "W", "game_id"])]


def main(recheck: bool = False, today: date | None = None) -> dict:
    """Add the games the file lacks; ``recheck`` also reads the recent and the undecided ones again."""
    games = read_season_csv("gamestats", path=pipeline_path(season_file("gamestats")),
                            usecols=["game_id", "game_date", "saves_for"])
    if games.empty:
        return {"status": "skip", "rows_written": 0, "reason": "no games this season yet"}
    path = public_path(season_file("player_stats"))
    old = (pd.read_csv(path, float_precision="round_trip") if os.path.exists(path)
           else pd.DataFrame(columns=["game_id", "date", "decision", "shots", "saves"]))
    dates = games.drop_duplicates("game_id").set_index("game_id")["game_date"].astype(str)
    recent = str(recheck_since(today))
    stored = set(old["game_id"])
    todo = set(dates.index) - stored
    if recheck:
        todo |= set(dates.index[dates >= recent]) | set(undecided(old)["game_id"])

    limiter, new = RateLimiter(2), []
    for game_id in sorted(int(g) for g in todo):
        limiter.wait()
        rows = parse_boxscore(game_id, get_boxscore(game_id))
        # A page without a winning goalie is not final yet: it never replaces stored rows.
        if game_id not in stored or any(r.get("decision") == "W" for r in rows):
            new += rows
    df = old
    if new:
        kept = old[~old["game_id"].isin({r["game_id"] for r in new})]
        df = pd.concat([f for f in (kept, pd.DataFrame(new)) if len(f)], ignore_index=True)
        df["number"] = df["number"].astype("Int64")      # one missing number must not turn 11 into 11.0
        df = df.sort_values(["date", "game_id"], kind="stable")
        if not atomic_write_csv(path, df, min_rows=int(len(old) * 0.95), label="player_stats"):
            return {"status": "fail", "rows_written": 0, "reason": f"{len(df)} rows built, {len(old)} stored"}

    missing = len(set(dates.index) - set(df["game_id"]))
    late = undecided(df)
    late = late.loc[late["date"].astype(str) < recent, "game_id"].nunique()
    # Saves, not shots: a goalie's own shot on goal counts for his team but is on no player's line.
    box = df.groupby("game_id")["saves"].sum()
    team = games.groupby("game_id")["saves_for"].sum().reindex(box.index)
    unlike = [int(g) for g in box.index[box != team] if dates.get(g, recent) < recent]
    print(f"  box scores: {len(todo)} games read, {df['game_id'].nunique()} stored ({len(df)} rows), {missing} missing, "
          f"{late} from before {recent} without a winning goalie, {len(unlike)} unlike their team rows")
    problems = [t for n, t in ((missing, f"{missing} finished games not stored"), (late, f"{late} without a winning goalie"),
                               (unlike, f"saves unlike the team rows in {unlike[:5]}")) if n]
    return {"status": "fail" if problems else "ok", "rows_written": len(new), "reason": ", ".join(problems)}


if __name__ == "__main__":
    print(main(recheck=True))
