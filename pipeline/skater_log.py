"""
skater_log.py — every game of a skater since 2022-23, one small file each, for the opened row on /props.

The row fetches his file when it is opened, so its chart and hit rates can be cut to any mix of
situations (home, at night, outside his division ...) and still reach 20 games back:

  public/data/skater_log/<player id>.json
  { games: [[date, opp, home, toi, g, a, sog, ppp, att, gameId, team, pp_toi, ixg, pp_goals, day, b2b], ...] }

Oldest first, regular season only.  `team` is his team that night, `ixg` the pony xG of his unblocked
attempts (null in a game the shot scrape misses), `day` 1 when the puck dropped before DAY_BEFORE at
the rink, `b2b` 1 when his team had played the night before.

prop_board.py writes the files for everyone on the board.  A file changes only when he has played, so
the hourly runs in between commit nothing.
"""
from __future__ import annotations

import glob
import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo

import pandas as pd

from io_utils import atomic_write_text, read_json
from paths import pipeline_path, public_path
from season import PREV_START_YEAR

GAMES_FILE = pipeline_path("nhl_historical_skater_games.csv")
SHOTS_FILE = pipeline_path("nhl_historical_shots.csv")
# Local puck drops of the seasons before the schedule_detail files start.
STARTS_FILE = pipeline_path("nhl_historical_starts.csv")
OUT_DIR = public_path("skater_log")
DAY_BEFORE = "17:00"
COLS = ["game_id", "date", "player_id", "team", "opp", "home", "toi", "goals", "assists", "points", "shots",
        "pp_goals", "pp_points", "attempts", "pp_toi", "ixg"]


def starts() -> dict:
    """{game id: local puck drop "HH:MM"} for every game with a known start."""
    out = {}
    if os.path.exists(STARTS_FILE):
        old = pd.read_csv(STARTS_FILE)
        out.update(zip(old["game_id"], old["start_local"]))
    for path in sorted(glob.glob(pipeline_path("data", "schedule_detail_*.json"))):
        for g in (read_json(path, {}) or {}).get("games", []):
            if g.get("start") and g.get("tz"):
                drop = datetime.fromisoformat(g["start"].replace("Z", "+00:00")).astimezone(ZoneInfo(g["tz"]))
                out[int(g["id"])] = drop.strftime("%H:%M")
    return out


def is_day(start: str | None) -> int | None:
    """1 for a local puck drop before DAY_BEFORE, 0 for a later one, None when it is not known."""
    return None if start is None else int(start < DAY_BEFORE)


def _archive() -> pd.DataFrame:
    """The seasons before last with pony xG per game (last season and this one come from prop_board.load_logs)."""
    if not os.path.exists(GAMES_FILE):
        return pd.DataFrame(columns=COLS)
    games = pd.read_csv(GAMES_FILE, usecols=lambda c: c in COLS)
    games = games[games["game_id"] // 1_000_000 < PREV_START_YEAR]
    if not os.path.exists(SHOTS_FILE):
        return games.assign(ixg=float("nan"))
    shots = pd.read_csv(SHOTS_FILE, usecols=["game_id", "player_id", "xG"])
    ixg = shots.groupby(["game_id", "player_id"], as_index=False)["xG"].sum().rename(columns={"xG": "ixg"})
    games = games.merge(ixg, on=["game_id", "player_id"], how="left")
    games.loc[games["game_id"].isin(set(shots["game_id"])) & games["ixg"].isna(), "ixg"] = 0.0
    return games


def load(recent: pd.DataFrame, start_times: dict) -> pd.DataFrame:
    """Every skater-game since the archive starts, oldest first, with `day` and `b2b`.
    `recent`: the logs of last season and this one, with ixg; `start_times`: starts()."""
    archive = _archive()
    frames = [f for f in (archive, recent[[c for c in COLS if c in recent.columns]]) if len(f)]
    out = pd.concat(frames, ignore_index=True).sort_values(["date", "game_id"], ignore_index=True)
    out["day"] = out["game_id"].map({gid: is_day(start) for gid, start in start_times.items()})
    nights = out[["team", "game_id", "date"]].drop_duplicates(["team", "game_id"])
    gap = pd.to_datetime(nights["date"]).groupby(nights["team"]).diff().dt.days
    second = set(zip(nights.loc[gap == 1, "team"], nights.loc[gap == 1, "game_id"]))
    out["b2b"] = [int(k in second) for k in zip(out["team"], out["game_id"])]
    return out


def _col(s: pd.Series, digits: int = 0) -> list:
    """A column as plain numbers, None where there is none."""
    return [None if pd.isna(v) else round(float(v), digits) if digits else int(v) for v in s]


def rows(part: pd.DataFrame) -> list:
    return [list(r) for r in zip(
        part["date"], part["opp"], _col(part["home"]), _col(part["toi"], 1), _col(part["goals"]), _col(part["assists"]),
        _col(part["shots"]), _col(part["pp_points"]), _col(part["attempts"]), _col(part["game_id"]), part["team"],
        _col(part["pp_toi"], 1), _col(part["ixg"], 2), _col(part["pp_goals"]), _col(part["day"]), _col(part["b2b"]))]


def write(ids, games: pd.DataFrame) -> int:
    """Write the file of every skater in `ids` whose games changed. Returns how many were written."""
    os.makedirs(OUT_DIR, exist_ok=True)
    n = 0
    for pid, part in games[games["player_id"].isin(set(ids))].groupby("player_id"):
        path = os.path.join(OUT_DIR, f"{int(pid)}.json")
        text = json.dumps({"games": rows(part)}, separators=(",", ":"))
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                if f.read() == text:
                    continue
        atomic_write_text(path, text)
        n += 1
    return n
