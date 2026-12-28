"""Skater bio table for aging and rookie priors (DESIGN §3.2.1).

Source: api-web ``/v1/player/{id}/landing`` of each skater who dressed in the season's lake games
(the stats REST ``skater/bios`` report stopped serving season queries on 2026-12-17).  Payloads
are kept in the lake (raw/player), so each player is fetched once; the season's rows are cached
gzipped under ``<out>/bio`` in the report's own column names, so caches of older seasons still load.

``players.parquet``: player_id, birth_date, position (C/L/R/D), pos_group (F/D), shoots,
draft_year, draft_overall (NaN = undrafted), first_season (first NHL regular season).
"""
from __future__ import annotations

import gzip
import json
import os

import pandas as pd


def _row(d: dict) -> dict:
    """One player landing payload in the column names of the old bios report."""
    draft = d.get("draftDetails") or {}
    nhl = [int(s["season"]) for s in d.get("seasonTotals") or []
           if s.get("leagueAbbrev") == "NHL" and s.get("gameTypeId") == 2]
    name = " ".join((d.get(k) or {}).get("default") or "" for k in ("firstName", "lastName")).strip()
    return {"playerId": int(d["playerId"]), "birthDate": d.get("birthDate"), "positionCode": d.get("position"),
            "shootsCatches": d.get("shootsCatches"), "draftYear": draft.get("year"),
            "draftOverall": draft.get("overallPick"), "firstSeasonForGameType": min(nhl) if nhl else None,
            "skaterFullName": name, "gameTypeId": 2}


def fetch_season(paths, season: str, *, refresh: bool = False, known=()) -> list[dict]:
    """Bio rows of the season's dressed skaters, except those in ``known`` (a season pack already
    carries them).  Only players without a cached row are looked up; one that cannot be fetched
    keeps his lake position with no draft slot, is reported, and is looked up again next time."""
    from bu.lake.build import read_table
    from bu.lake.fetch import Fetcher, Task, read_raw
    p = paths.bio_raw(season)
    rows = []
    if os.path.exists(p) and not refresh:
        with gzip.open(p, "rt") as f:
            rows = json.load(f)
    lu = read_table(paths.lake, "players", [season], columns=["player_id", "position", "games_dressed"])
    pos = {int(r.player_id): r.position for r in lu.itertuples() if r.games_dressed > 0 and r.position != "G"}
    have = {int(r["playerId"]) for r in rows if r.get("playerId") is not None} | {int(k) for k in known}
    need = sorted(set(pos) - have)
    if not need:
        return rows
    Fetcher(paths.lake).run([Task("player", season, str(k)) for k in need], label="player bios")
    raw = {k: paths.lake.raw_path("player", season, k) for k in need}
    missing = [k for k in need if not os.path.exists(raw[k])]
    if missing:
        print(f"  [WARN] no bio for {len(missing)} of {len(need)} new skaters: {missing[:10]}")
    rows = rows + [_row(read_raw(raw[k])) for k in need if k not in set(missing)]
    tmp = p + ".tmp"
    with gzip.open(tmp, "wt") as f:
        json.dump(rows, f)
    os.replace(tmp, p)
    return rows + [{"playerId": k, "positionCode": pos[k], "gameTypeId": 2} for k in missing]


def build_players(paths, seasons, *, refresh_current: str | None = None, write: bool = True,
                  known=()) -> pd.DataFrame:
    recs = {}
    for s in sorted(str(x) for x in seasons):
        for r in fetch_season(paths, s, refresh=(s == refresh_current), known=known):
            pid = r.get("playerId")
            if pid is None:
                continue
            pos = r.get("positionCode")
            fs = [v for v in (r.get("firstSeasonForGameType") if r.get("gameTypeId", 2) == 2 else None,
                              (recs.get(int(pid)) or {}).get("first_season")) if v]
            recs[int(pid)] = {
                "player_id": int(pid), "birth_date": r.get("birthDate"), "position": pos,
                "pos_group": "D" if pos == "D" else "F", "shoots": r.get("shootsCatches"),
                "draft_year": r.get("draftYear"), "draft_overall": r.get("draftOverall"),
                "first_season": min(fs) if fs else None,
                "name": r.get("skaterFullName"),
            }
    df = pd.DataFrame(list(recs.values()))
    if len(df):
        df["draft_overall"] = pd.to_numeric(df["draft_overall"], errors="coerce")
        df["draft_year"] = pd.to_numeric(df["draft_year"], errors="coerce")
        df["first_season"] = pd.to_numeric(df["first_season"], errors="coerce")
    if write:
        df.to_parquet(paths.players(), index=False)
    return df


def age_at(birth_date: pd.Series, season: str) -> pd.Series:
    """Age in years on 1 February of the season (mid-season reference)."""
    ref = pd.Timestamp(f"{int(str(season)[:4]) + 1}-02-01")
    bd = pd.to_datetime(birth_date, errors="coerce")
    return (ref - bd).dt.days / 365.25
