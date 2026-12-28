#!/usr/bin/env python3
"""
build_milestones_base.py - the career totals milestones.py starts from: every NHL player's regular-season
numbers by franchise through 2025-26, written to pipeline/milestones_base.json.gz. milestones.py adds each
later season itself, so this ran once, in December 2026, when the NHL closed the reports that page used to
read. Kept for reproducibility.

  * Games, goals, assists, points, power play, game-winners, shots, goalie lines and the Hall of Fame flag:
    the season lines on every player's page (api-web player/{id}/landing), ids from the NHL player search.
    One request per player, at most 2 a second (the lake backfill's ceiling): about 80 minutes. Pages are
    kept in <pages.jsonl> as they arrive, so a stopped run goes on where it left off.
  * Hits, blocked shots and faceoff wins, which the pages lack: the lake's play-by-play (2010-11 on) and
    MoneyPuck's season files (2007-08 to 2009-10). Where a milestones.json from before the closure (git
    history) has the NHL's own career total, that is used instead. An active player whose career began
    before 2007-08 and has no such total is listed in ``uncounted``: the page leaves that stat out.
  * ``reached``: how many players had passed each round number of those three, from the same old files.

Usage (from pipeline/): python3 tools/build_milestones_base.py <pages.jsonl>
Needs the local lake (data/lake or $PONYXG_LAKE_DIR) and the 2026-27 skater logs.
"""
from __future__ import annotations

import collections
import csv
import gzip
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from statistics import mode

_PIPELINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _PIPELINE not in sys.path:
    sys.path.insert(0, _PIPELINE)

import pandas as pd

from bu.lake.paths import Lake
from bu.lake.ratelimit import RateLimiter
from fetch_moneypuck import SKATERS_URL, _csv
from fetch_skater_games import games_file
from http_utils import get_json
from milestones import BASE, COUNTED, GOALIE_CAREER, SKATER_CAREER, SKATER_FIELDS, WEB

THROUGH = 2025                 # last season in the base (start year)
CLOSED = "2026-12-18"          # milestones.json holds the NHL's own totals up to here
FIRST_COUNTED = 2007           # MoneyPuck's first season; the lake starts in LAKE_FIRST
LAKE_FIRST = 2010
SEARCH = "https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=30000&q=*"
FIELDS = {"gp": "gamesPlayed", "g": "goals", "a": "assists", "p": "points", "ppg": "powerPlayGoals",
          "ppp": "powerPlayPoints", "gwg": "gameWinningGoals", "sog": "shots", "w": "wins", "so": "shutouts"}
# Clubs that moved or were renamed, by today's club (records.nhl.com franchises). The original Jets'
# records are Winnipeg's; Utah's franchise starts in 2024-25, so Phoenix and Arizona belong to none.
MOVED = {"Toronto Arenas": "TOR", "Toronto St. Patricks": "TOR", "Detroit Cougars": "DET", "Detroit Falcons": "DET",
         "Minnesota North Stars": "DAL", "Atlanta Flames": "CGY", "Kansas City Scouts": "NJD",
         "Colorado Rockies": "NJD", "Quebec Nordiques": "COL", "Hartford Whalers": "CAR",
         "Winnipeg Jets (1979)": "WPG", "Atlanta Thrashers": "WPG", "Utah Hockey Club": "UTA"}
GONE = ("Ottawa Senators (1917)", "St. Louis Eagles", "Montreal Wanderers", "Montreal Maroons", "Quebec Bulldogs",
        "Hamilton Tigers", "New York Americans", "Brooklyn Americans", "Pittsburgh Pirates", "Philadelphia Quakers",
        "Oakland Seals", "California Golden Seals", "Cleveland Barons", "Phoenix Coyotes", "Arizona Coyotes")


def read_pages(path: str) -> tuple[list[dict], set[int]]:
    """Every NHL player's page, trimmed to his regular-season NHL lines, and the ids of active players."""
    found = [p for p in get_json(SEARCH, timeout=60) if p.get("lastSeasonId")]
    ids = {int(p["playerId"]) for p in found}
    pages = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            pages = {d["id"]: d for d in map(json.loads, f)}
    limiter = RateLimiter(2)

    def page(pid):
        limiter.wait()
        d = get_json(f"{WEB}/player/{pid}/landing", ua="plain")
        return {"id": pid, "first": d["firstName"]["default"], "last": d["lastName"]["default"], "pos": d["position"],
                "hof": int(bool(d.get("inHHOF"))),
                "seasons": [{"season": s["season"], "team": s["teamName"]["default"],
                             **{f: s.get(f) for f in (*FIELDS.values(), "shotsAgainst", "goalsAgainst")}}
                            for s in d.get("seasonTotals") or [] if s["leagueAbbrev"] == "NHL" and s["gameTypeId"] == 2]}

    with open(path, "a", encoding="utf-8") as f, ThreadPoolExecutor(6) as ex:
        for d in ex.map(page, sorted(ids - pages.keys())):
            pages[d["id"]] = d
            f.write(json.dumps(d, ensure_ascii=False) + "\n")
    return list(pages.values()), {int(p["playerId"]) for p in found if p["active"]}


def season_lines(pages: list[dict]) -> pd.DataFrame:
    with open(os.path.join(_PIPELINE, "nhl_teams.csv"), encoding="utf-8") as f:
        clubs = {**{r["Team Name"]: r["Team Tricode"] for r in csv.DictReader(f)}, **MOVED, **dict.fromkeys(GONE, "")}
    return pd.DataFrame([{"player_id": d["id"], "goalie": d["pos"] == "G", "team": clubs[s["team"]],
                          "season": s["season"] // 10_000, **{k: s.get(f) or 0 for k, f in FIELDS.items()},
                          # Before 1955 many seasons list goals against but no shots.
                          "sv": s["shotsAgainst"] - s["goalsAgainst"] if s.get("shotsAgainst") else 0}
                         for d in pages for s in d["seasons"] if s["season"] // 10_000 <= THROUGH])


def counted_lines() -> pd.DataFrame:
    """player_id, season and his hits, blocked shots and faceoff wins, 2007-08 on."""
    frames = []
    for year in range(FIRST_COUNTED, LAKE_FIRST):
        d = _csv(SKATERS_URL.format(year=year))
        d = d[d["situation"] == "all"].rename(columns={"playerId": "player_id", "I_F_hits": "hit",
                                                       "shotsBlockedByPlayer": "blk", "faceoffsWon": "fow"})
        frames.append(d[["player_id", *COUNTED]].assign(season=year))
    for year in range(LAKE_FIRST, THROUGH + 1):
        d = pd.read_parquet(Lake().table_path("events", f"{year}{year + 1}"),
                            columns=["game_id", "type_desc", "reason", "hitter_id", "blocker_id", "fo_winner_id"])
        d = d[(d["game_id"] // 10_000 % 100 == 2) & (d["reason"] != "teammate-blocked")]
        by = {key: d.loc[d["type_desc"] == kind, col].dropna().astype(int).value_counts() for key, kind, col in
              (("hit", "hit", "hitter_id"), ("blk", "blocked-shot", "blocker_id"), ("fow", "faceoff", "fo_winner_id"))}
        frames.append(pd.DataFrame(by).fillna(0).rename_axis("player_id").reset_index().assign(season=year))
    return pd.concat(frames, ignore_index=True).astype(int)


def published(counts: pd.DataFrame) -> tuple[pd.DataFrame, dict, set]:
    """The NHL's numbers in every milestones.json before the closure, taken back to the end of THROUGH with
    our own logs of the season since; files disagree only while a night's games are in progress, so the most
    common value stands.  Returns every player's career hits, blocked shots and faceoff wins (its totals
    over ours), {stat: {round number: players there}} and the (player, stat) pairs that are the NHL's."""
    path = "public/data/milestones.json"
    root = os.path.dirname(_PIPELINE)
    commits = subprocess.run(["git", "log", "--format=%h", f"--until={CLOSED}", "--", path], cwd=root, check=True,
                             capture_output=True, text=True).stdout.split()
    logs = pd.read_csv(games_file(THROUGH + 1)).rename(columns={SKATER_FIELDS[k]: k for k in COUNTED})
    files, totals = [], collections.defaultdict(list)
    for commit in commits:
        doc = json.loads(subprocess.run(["git", "show", f"{commit}:{path}"], cwd=root, check=True,
                                        capture_output=True).stdout)
        night = datetime.fromisoformat(doc["built_at"].replace("Z", "+00:00")) - timedelta(hours=10)
        since = logs[logs["date"] <= night.strftime("%Y-%m-%d")].groupby("player_id")[list(COUNTED)].sum()
        items = [i for i in doc["items"] if i["kind"] == "career" and i["stat"] in COUNTED]
        files.append((since, {(i["stat"], i["target"]): i["club"] for i in items}))
        for i in items:
            totals[(i["p"], i["stat"])].append(i["have"] - int(since[i["stat"]].get(i["p"], 0)))
    career = counts.groupby("player_id")[list(COUNTED)].sum()
    official = pd.Series({k: mode(v) for k, v in totals.items()}).unstack()
    career = official.combine_first(career).fillna(0).astype(int).rename_axis("player_id")
    clubs = collections.defaultdict(list)
    for since, sizes in files:
        now = career.add(since, fill_value=0)
        for (key, target), size in sizes.items():
            before = career[key].reindex(now.index, fill_value=0)
            clubs[(key, target)].append(size - int(((before < target) & (now[key] >= target)).sum()))
    reached = {key: {t: mode(v) for (k, t), v in sorted(clubs.items()) if k == key} for key in COUNTED}
    return career, reached, set(totals)


def main(pages_path: str) -> None:
    pages, active = read_pages(pages_path)
    lines, counts = season_lines(pages), counted_lines()
    career, reached, official = published(counts)
    # Where the NHL's total differs from ours, the difference goes to the seasons before THROUGH.
    gap = career.sub(counts.groupby("player_id")[list(COUNTED)].sum(), fill_value=0).astype(int)
    counts = pd.concat([counts, gap[gap.any(axis=1)].reset_index().assign(season=THROUGH - 1)], ignore_index=True)
    old = lines[~lines["goalie"]].groupby("player_id")["season"].min()
    old = active & set(old[old < FIRST_COUNTED].index)

    def rows(df, keys):
        df = df.assign(last=(df["season"] == THROUGH).astype(int)).reindex(columns=["player_id", "team", "last", *keys])
        df = df.fillna({"team": ""}).fillna(0).groupby(["player_id", "team", "last"])[list(keys)].sum()
        return df.astype(int).reset_index().values.tolist()

    base = {"through": THROUGH,
            "skaters": rows(pd.concat([lines[~lines["goalie"]], counts], ignore_index=True), SKATER_CAREER),
            "goalies": rows(lines[lines["goalie"]], GOALIE_CAREER),
            # Some pages spell a Mc name with one capital ("Randy Mckay").
            "names": {d["id"]: re.sub(r"\bMc([a-z])", lambda m: "Mc" + m[1].upper(), f"{d['first']} {d['last']}")
                      for d in pages if d["seasons"]},
            "hof": sorted(d["id"] for d in pages if d["hof"] and d["seasons"]),
            "uncounted": {key: sorted(p for p in old if (p, key) not in official) for key in COUNTED},
            "reached": reached}
    with open(BASE, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as z:
        z.write(json.dumps(base, ensure_ascii=False, separators=(",", ":")).encode())
    print(f"{len(pages)} pages, {len(base['skaters'])} skater and {len(base['goalies'])} goalie rows, "
          f"{len(base['hof'])} Hall of Famers, uncounted {({k: len(v) for k, v in base['uncounted'].items()})}, "
          f"{os.path.getsize(BASE) / 1024:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1])
