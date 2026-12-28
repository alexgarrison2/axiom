"""fetch_nhl_goalie_stats.py - season goalie lines for the current and previous season,
from the NHL club pages (api-web /v1/club-stats/{TRI}/{season}/2).

Writes
  public/data/goalie_season_lines.json
      {season_id, prev_season_id, generated_at,
       goalies: {"Full Name": {cur: {w,l,ot,svpct,gaa,gp} | null,
                               prev: {w,l,ot,svpct,gaa,gp} | null}}}
  pipeline/nhl_goalie_stats.json   (legacy flat map, CURRENT season only)
      {"Full Name": "(W-L-O) | .SV% | GAA"}

A goalie who has not played this season has cur = null (and no legacy
line), so last season's numbers are never shown as this season's.  Runs in
both the full and the lite update.
"""
from __future__ import annotations

import csv
import json
import os
import unicodedata
from concurrent.futures import ThreadPoolExecutor

from season import SEASON_ID, PREV_SEASON_ID

PIPELINE_DIR = os.path.dirname(os.path.abspath(__file__))
LINES_FILE = os.path.join(PIPELINE_DIR, "..", "public", "data", "goalie_season_lines.json")
LEGACY_FILE = os.path.join(PIPELINE_DIR, "nhl_goalie_stats.json")


def _club(tri, season_id):
    """A club's regular-season goalie table ([] before it has one: the page is a 404 until then)."""
    from http_utils import HttpError, get_json
    try:
        return get_json(f"https://api-web.nhle.com/v1/club-stats/{tri}/{season_id}/2", ua="plain").get("goalies") or []
    except HttpError as e:
        if e.status == 404:
            return []
        raise


def to_line(rows):
    """A goalie's club rows (one per club he played for) -> {w,l,ot,svpct,gaa,gp}."""
    t = {k: sum(r.get(k) or 0 for r in rows) for k in ("wins", "losses", "overtimeLosses", "gamesPlayed",
                                                       "saves", "shotsAgainst", "goalsAgainst", "timeOnIce")}
    return {
        "w": t["wins"], "l": t["losses"], "ot": t["overtimeLosses"],
        "svpct": round(t["saves"] / t["shotsAgainst"], 5) if t["shotsAgainst"] else 0.0,
        "gaa": round(t["goalsAgainst"] * 3600 / t["timeOnIce"], 2) if t["timeOnIce"] else 0.0,
        "gp": t["gamesPlayed"],
    }


def _name(r):
    """Full name without accents, as the lineup and starting-goalie sources spell it."""
    full = f"{r['firstName']['default']} {r['lastName']['default']}"
    return "".join(c for c in unicodedata.normalize("NFKD", full) if not unicodedata.combining(c))


def club_goalies(season_id):
    """[(tricode, row)] for every goalie with a game, from the 32 club pages."""
    with open(os.path.join(PIPELINE_DIR, "nhl_teams.csv")) as f:
        tris = [r["Team Tricode"] for r in csv.DictReader(f)]
    with ThreadPoolExecutor(4) as ex:
        clubs = list(ex.map(lambda tri: _club(tri, season_id), tris))
    return [(tri, r) for tri, rows in zip(tris, clubs) for r in rows if r.get("gamesPlayed")]


def season_lines(season_id):
    """{full name: line} for every goalie with a game."""
    by_goalie = {}
    for _, r in club_goalies(season_id):
        by_goalie.setdefault(r["playerId"], []).append(r)
    return {_name(rows[0]): to_line(rows) for rows in by_goalie.values()}


def fetch_nhl_goalie_stats():
    from io_utils import atomic_write_json, utc_now_iso
    from season_context import format_goalie_line
    print(f"Fetching goalie season lines ({SEASON_ID} and {PREV_SEASON_ID})...")
    try:
        with open(LINES_FILE) as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {}
    stored = {k: {n: g[k] for n, g in (old.get("goalies") or {}).items() if g.get(k)} for k in ("cur", "prev")}
    try:
        cur = season_lines(SEASON_ID)
        # Last season is over: its lines are read once.
        prev = stored["prev"] if old.get("prev_season_id") == PREV_SEASON_ID else season_lines(PREV_SEASON_ID)
    except Exception as e:
        print(f"Error fetching goalie stats: {e}")
        return {"status": "fail", "reason": str(e)[:200]}
    if not prev:
        return {"status": "fail", "reason": f"no {PREV_SEASON_ID} goalie lines returned"}
    games = {k: sum(g["gp"] for g in v.values()) for k, v in (("new", cur), ("stored", stored["cur"]))}
    if old.get("season_id") == SEASON_ID and games["new"] < games["stored"]:
        return {"status": "fail", "reason": f"club pages list {games['new']} goalie games, {games['stored']} stored"}
    goalies = {n: {"cur": cur.get(n), "prev": prev.get(n)} for n in sorted({*cur, *prev})}
    # Only rewrite when a line changed, so an hourly run with no new games
    # leaves the committed file (and its generated_at) untouched.
    if old.get("season_id") != SEASON_ID or old.get("goalies") != goalies:
        out = {"season_id": SEASON_ID, "prev_season_id": PREV_SEASON_ID, "generated_at": utc_now_iso(),
               "goalies": goalies}
        atomic_write_json(LINES_FILE, out, indent=1, label="goalie_season_lines.json")
    legacy = {n: format_goalie_line(g["cur"]) for n, g in goalies.items() if g.get("cur")}
    atomic_write_json(LEGACY_FILE, legacy, indent=4, label="nhl_goalie_stats.json")
    print(f"  {len(cur)} goalies with {SEASON_ID} games, {len(prev)} with {PREV_SEASON_ID} games")
    return {"status": "ok", "rows_written": len(goalies)}


def load_goalie_season_lines(path=LINES_FILE):
    """{name: {cur, prev}} for this season, or {} (wrong season or missing)."""
    try:
        with open(path) as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    if str(d.get("season_id")) != SEASON_ID:
        print(f"  [WARN] goalie_season_lines.json is for {d.get('season_id')}, not {SEASON_ID} - ignored")
        return {}
    return d.get("goalies") or {}


if __name__ == "__main__":
    print(fetch_nhl_goalie_stats())
