"""
prop_board.py — public/data/props.json for the /props page.

Joins five inputs per skater:
  * game logs        nhl_season_*_skater_games.csv (current + previous season;
                     the last LOG_GAMES games, flagged by season, feed the
                     page's L5/L10/L20 tapes), plus the seasons before
                     (skater_log.py, which also writes each skater's full history
                     to its own file for the opened row)
  * shot xG          nhl_season_*_shots.csv (pony xG per shot, summed per game)
  * lines            DailyFaceoff lineups (forward line / D pair / PP unit,
                     movement up/down) for linemate context, and how long each
                     unit has been together and how it splits its shots (line_units.py)
  * book prices      Bovada player props (pipeline/player_props.json)
  * fair prices      prop_model.py (game model expected goals as team context)

The slate is today's games (America/New_York). Every skater on a current
DailyFaceoff lineup or with a game this season is listed; slate skaters also
carry tonight's opponent, fair probabilities, book prices and `vs` ({n, key: hits}:
the board's H2H column, over his last VS_GAMES games against tonight's opponent).

What the opened rows share is a second file, public/data/props_detail.json, fetched
by the browser when the first row is opened:
  { generated_at, slate_date,
    lineups: { TRI: { f1: [[slot, name, id], ...], d1: ..., pp1: ..., pp2: ... } },  # id null when unmatched
    units: { TRI: { f1: { last, gp, shots, assists }, ... } },   # line_units.py; lists in the lineup's order
    starts: { avg: [shots, goals],                     # what a starter has faced and let in per start this season
              goalies: { name: [[date, opp, home, shots, goals, gsax, gameId,          # tonight's, oldest first
                                 minutes, relieved, [shots that went in, 1 = the first he faced]], ...] } },
    allowed: { windows: [szn, l20, l10, h, a],         # this season, last 20 / 10, at home, on the road
               teams: { TRI: { stat: [[value, rank], ...] } } } }   # one pair per window, null without games

  stat: sog, g, a, pts, ppp + F or D = allowed per game to forwards or to defencemen; att, xga, ppo = shot
  attempts, pony xG and power plays given up by the team; rank 1 = gives up the most.
  pk = penalty kill % as [value, rank, killed, faced], rank 1 = the best.

Shape (keys kept short; the file is fetched by the browser):
  { generated_at, season, prev_season, slate_date, props: [...],
    games: [{ id, start, day, home, away, home_xg, away_xg, total, priced,   # day: before 5 PM at the rink
              goalies: {home, away: {name, status, gsax}}, rest: {home, away} }],
    allowed: { TRI: { stat: [value, rank] } },      # this season; the by-position stats above and pk
    players: [{ id, name, team, pos, unit, pp, move, mates: [ids], gp, gp_prev,
                game, opp, home, toi, fair: {key: p}, book: {key: {...}},
                proj: {sog, g, a, pts, ppp},                  # expected count tonight
                log: [[date, opp, home, toi, g, a, sog, ppp, prev, att, gameId], ...],
                cur: {key: hits}, prev: {key: hits} }] }
"""
from __future__ import annotations

import os
import unicodedata

import numpy as np
import pandas as pd

import line_units
import prop_model as pm
import skater_log
from fetch_skater_games import games_file
from io_utils import atomic_write_json, keep_if_unchanged, read_json, utc_now_iso
from paths import pipeline_path, public_path
from season import START_YEAR, PREV_START_YEAR, SEASON_ID, PREV_SEASON_ID, read_season_csv, season_file, today_local

OUT_FILE = public_path("props.json")
# Page category -> prop_model expected-count column.
PROJ = {"sog": "lam_shots", "g": "lam_goals", "a": "lam_assists", "pts": "lam_points", "ppp": "lam_pp_points"}
DETAIL_FILE = public_path("props_detail.json")
# Prop model arm (tools/prereg_props_calib.json, prereg_props_shrink.json); PONYXG_PROP_ARM=struct_cal rolls
# back the 2026-11-23 prior weights, =base the whole recalibration.
ARM = os.environ.get("PONYXG_PROP_ARM") or pm.DEFAULT_ARM
if ARM not in pm.ARMS:
    print(f"  props: unknown PONYXG_PROP_ARM={ARM!r}, using {pm.DEFAULT_ARM!r}")
    ARM = pm.DEFAULT_ARM
LOG_GAMES = 20
VS_GAMES = 10
GOALIE_STARTS = 8
# Seconds another goalie has to play before a start counts as cut short; briefer breaks are for repairs.
RELIEVED = 300
UNITS = ["f1", "f2", "f3", "f4", "d1", "d2", "d3"]
# What a defence gives up: page stat -> (column, decimals), by position from the skater logs ...
ALLOWED = {"sog": ("shots", 1), "g": ("goals", 2), "a": ("assists", 2), "pts": ("points", 2), "ppp": ("pp_points", 2)}
# ... and by the whole team from gamestats.
TEAM_ALLOWED = {"att": ("attempts_ag", 1), "xga": ("xG_against", 2), "ppo": ("pk_opportunities", 2)}
WINDOWS = ("szn", "l20", "l10", "h", "a")
SOG_KEYS = {1.5: "sog15", 2.5: "sog25", 3.5: "sog35", 4.5: "sog45"}
# What the board prices: the tested markets (pm.PROPS, the set the pre-registered backtests score)
# plus SOG 4.5, which the book posts for a handful of high-volume shooters. It is priced like the
# other shot lines (same shot-count tail, same walk-forward shift) but stays out of those tests.
BOARD_PROPS = pm.PROPS + [("sog45", "shots", 5)]
ONE_WAY = ["atg", "a1", "p1", "p2", "ppp1"]
LABELS = {"sog15": "SOG 1.5", "sog25": "SOG 2.5", "sog35": "SOG 3.5", "sog45": "SOG 4.5", "atg": "ATG", "a1": "1+ AST",
          "p1": "1+ PTS", "p2": "2+ PTS", "ppp1": "1+ PPP"}


def norm(name: str) -> str:
    s = unicodedata.normalize("NFD", name or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower().replace("-", " ").replace(".", "")
    return " ".join("".join(c for c in s if c.isalnum() or c == " ").split())


def load_logs() -> pd.DataFrame:
    frames = []
    for y in (PREV_START_YEAR, START_YEAR):
        if os.path.exists(games_file(y)):
            f = pd.read_csv(games_file(y))
            f["prev"] = int(y != START_YEAR)
            frames.append(f)
    logs = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()
    if logs.empty:
        return logs
    ixg, scraped = load_ixg()
    logs = logs.merge(ixg, on=["game_id", "player_id"], how="left")
    # In a scraped game, no unblocked attempt is 0 xG; games the shot scrape has not reached stay missing.
    logs.loc[logs["game_id"].isin(scraped) & logs["ixg"].isna(), "ixg"] = 0.0
    return logs


def load_ixg() -> tuple[pd.DataFrame, set]:
    """Individual xG per (game, shooter): pony xG summed over his unblocked attempts,
    and the set of games the shot scrape covers."""
    frames = []
    for y in (PREV_START_YEAR, START_YEAR):
        path = pipeline_path(season_file("shots", y))
        if os.path.exists(path):
            frames.append(pd.read_csv(path, usecols=["game_id", "player_id", "xG"]))
    if not frames:
        return pd.DataFrame(columns=["game_id", "player_id", "ixg"]), set()
    shots = pd.concat(frames, ignore_index=True)
    ixg = shots.groupby(["game_id", "player_id"], as_index=False)["xG"].sum().rename(columns={"xG": "ixg"})
    return ixg, set(shots["game_id"])


def _int(v):
    return None if pd.isna(v) else int(v)


def _slate(today: str):
    """Today's games, {game id: (home xG, away xG)} and the odds file."""
    games = [g for g in read_json(pipeline_path("upcoming_games.json"), []) or []
             if g.get("gameDate") == today and str(g.get("gameType", 2)) == "2"]
    xg = {}
    pred_path = public_path("predictions_detailed.csv")
    if os.path.exists(pred_path):
        pred = pd.read_csv(pred_path, usecols=["nhl_game_id", "home_xg", "away_xg"])
        xg = {int(r.nhl_game_id): (r.home_xg, r.away_xg) for r in pred.itertuples()}
    odds = read_json(pipeline_path("odds.json"), {}) or {}
    return games, xg, odds


def _ids_by_name(latest: pd.DataFrame) -> dict:
    """Skater ids by (name, team), by (name, D or F, team) for namesakes on one team (Vancouver's two
    Elias Petterssons), and by (last name, D or F, team) where that is one skater."""
    out, last_names = {}, {}
    for pid, r in latest.iterrows():
        name, group = norm(r["name"]), "D" if r["pos"] == "D" else "F"
        out[(name, r["team"])] = out[(name, group, r["team"])] = pid
        last_names.setdefault((name.split()[-1], group, r["team"]), []).append(pid)
    for key, pids in last_names.items():
        if len(pids) == 1:
            out.setdefault(key, pids[0])
    return out


def _match(ids: dict, p: dict, team: str) -> int | None:
    """The id of a posted skater. DailyFaceoff and the NHL disagree on first names (Zack / Zachary Bolduc),
    so the last name settles it when only one skater on the team fits."""
    name, group = norm(p.get("name")), "D" if (p.get("pos") or "").lower() in ("ld", "rd", "d") else "F"
    for key in ((name, group, team), (name, team), (name.split()[-1] if name else "", group, team)):
        if key in ids:
            return ids[key]
    return None


def _lineups(id_by_name: dict) -> dict:
    """{player_id: {unit, pp, move, mates_names}} from DailyFaceoff lineups."""
    out = {}
    raw = read_json(pipeline_path("team_lineups.json"), {}) or {}
    for team, lu in raw.items():
        if not isinstance(lu, dict):
            continue
        for unit in UNITS:
            members = lu.get(unit) or []
            ids = [_match(id_by_name, p, team) for p in members]
            for p, pid in zip(members, ids):
                if pid is None:
                    continue
                out[pid] = {"unit": unit.upper(), "pp": p.get("ppUnit"), "move": p.get("movement"),
                            "mates": [m for m in ids if m is not None and m != pid], "team": team}
    return out


def _lineup_chart(id_by_name: dict) -> dict:
    """{team: {f1: [[slot, name, id], ...], ..., pp1: [...], pp2: [...]}}: the posted even-strength lines
    and the power-play units (forwards in line order, then defence). id is None for a skater with no log."""
    out = {}
    raw = read_json(pipeline_path("team_lineups.json"), {}) or {}
    for team, lu in raw.items():
        if not isinstance(lu, dict):
            continue
        chart = {}
        for unit in UNITS:
            for p in lu.get(unit) or []:
                pid = _match(id_by_name, p, team)
                row = [(p.get("pos") or "").upper(), p.get("name"), None if pid is None else int(pid)]
                chart.setdefault(unit, []).append(row)
                if p.get("ppUnit"):
                    chart.setdefault(f"pp{int(p['ppUnit'])}", []).append(row)
        if chart:
            out[team] = chart
    return out


def _allowed(gs: pd.DataFrame, logs: pd.DataFrame, tri_by_name: dict) -> dict:
    """What each team has given up per game this season, in every window, with its rank (layout above).

    Skaters are split into forwards and defencemen only: over 2022-27 what a team had allowed to centres or
    to wingers alone called its next game worse than what it had allowed to all skaters (r 0.07 and 0.10
    against 0.11 and 0.13 for shots), while forwards and defencemen each held up."""
    cur = logs[logs["prev"] == 0] if len(logs) else logs
    if cur.empty:
        return {"windows": list(WINDOWS), "teams": {}}
    cols = {col: stat for stat, (col, _) in ALLOWED.items()}
    side = cur.assign(group=np.where(cur["pos"] == "D", "D", "F"), at_home=1 - cur["home"])
    nights = side.pivot_table(index=["opp", "game_id", "date", "at_home"], columns="group", values=list(cols), aggfunc="sum", fill_value=0)
    nights.columns = [cols[col] + group for col, group in nights.columns]
    nights = nights.reset_index().rename(columns={"opp": "tri"})
    digits = {f"{stat}{g}": nd for stat, (_, nd) in ALLOWED.items() for g in "FD" if f"{stat}{g}" in nights}
    team = {col: stat for stat, (col, _) in TEAM_ALLOWED.items()}
    if len(gs) and {*team, "pp_goals_against"} <= set(gs.columns):
        gs = gs.assign(tri=gs["team"].map(tri_by_name))[["tri", "game_id", *team, "pp_goals_against"]]
        nights = nights.merge(gs.rename(columns=team), on=["tri", "game_id"], how="left")
        digits.update({stat: nd for stat, (_, nd) in TEAM_ALLOWED.items()})
    nights = nights.sort_values(["date", "game_id"])
    by = nights.groupby("tri")
    windows = {"szn": nights, "l20": by.tail(20), "l10": by.tail(10), "h": nights[nights["at_home"] == 1], "a": nights[nights["at_home"] == 0]}
    teams = {tri: {} for tri in by.groups}

    def put(stat, w, values, ranks, *extra):
        for tri in teams:
            cells = teams[tri].setdefault(stat, [None] * len(WINDOWS))
            if tri in values.index and pd.notna(values[tri]):
                cells[WINDOWS.index(w)] = [values[tri], int(ranks[tri]), *(int(e[tri]) for e in extra)]

    for w, part in windows.items():
        mean = part.groupby("tri")[list(digits)].mean()
        for stat, nd in digits.items():
            put(stat, w, mean[stat].round(nd), mean[stat].rank(ascending=False, method="min"))
        if "ppo" in digits:
            tot = part.groupby("tri")[["pp_goals_against", "ppo"]].sum()
            killed = tot["ppo"] - tot["pp_goals_against"]
            pct = 100 * killed / tot["ppo"]
            put("pk", w, pct.round(1), pct.rank(ascending=False, method="min"), killed, tot["ppo"])
    return {"windows": list(WINDOWS), "teams": teams}


def _tri_by_name() -> dict:
    teams = pd.read_csv(pipeline_path("nhl_teams.csv"))
    return dict(zip(teams["Common Name"], teams["Team Tricode"]))


def _book(entry: dict | None) -> dict:
    """Book prices for one player: O/U markets de-vigged, one-way markets raw (vig included)."""
    if not entry:
        return {}
    out = {}
    for ln in entry.get("sog") or []:
        key = SOG_KEYS.get(float(ln["line"]))
        if not key:
            continue
        po, pu = pm.american_to_prob(ln.get("over")), pm.american_to_prob(ln.get("under"))
        fair_over = po / (po + pu) if po and pu else po
        out[key] = {"over": ln.get("over"), "under": ln.get("under"), "imp": round(fair_over, 4) if fair_over else None,
                    "devig": bool(po and pu)}
    for key in ONE_WAY:
        if entry.get(key) is not None:
            out[key] = {"over": entry[key], "imp": round(pm.american_to_prob(entry[key]), 4), "devig": False}
    return out


def _goalie(name, status, ratings: dict) -> dict | None:
    if not name:
        return None
    r = ratings.get(name) or {}
    gsax = r.get("gsax_per_game")
    return {"name": name, "status": status, "gsax": None if gsax is None else round(float(gsax), 2)}


def _went_in(year: int) -> dict:
    """{(game, goalie): which of the shots he faced went in, 1 = the first} over a season's shot scrape."""
    path = pipeline_path(season_file("shots", year))
    if not os.path.exists(path):
        return {}
    shots = pd.read_csv(path, usecols=["game_id", "event_id", "period", "time_seconds", "goalie_id", "is_goal", "event_type"])
    shots = shots[shots["event_type"].isin([505, 506]) & shots["goalie_id"].notna()].astype({"goalie_id": int})
    shots = shots.sort_values(["game_id", "period", "time_seconds", "event_id"])
    shots["nth"] = shots.groupby(["game_id", "goalie_id"]).cumcount() + 1
    return shots[shots["is_goal"] == 1].groupby(["game_id", "goalie_id"])["nth"].agg(list).to_dict()


def _starts(names: set) -> dict:
    """The last GOALIE_STARTS starts of each named goalie, this season and last, and the league's average start.

    The numbers are the goalie page's own (public/data/pony). It has everyone who played in goal, and
    gamestats says who started: a night in relief stays out, a start he was pulled from stays in."""
    frames = []
    for y in (PREV_START_YEAR, START_YEAR):
        pony = read_json(public_path("pony", f"{y}{y + 1}.json"), {}) or {}
        path = pipeline_path(season_file("gamestats", y))
        if not pony.get("goalies") or not os.path.exists(path):
            continue
        rows = pd.DataFrame(pony["goalies"], columns=pony["goalie_cols"])
        rows["name"] = [norm(" ".join((pony["players"].get(str(pid)) or ["", ""])[:2])) for pid in rows["player"]]
        rows["date"] = [pony["games"][str(gid)][0] for gid in rows["game"]]
        teams = pd.read_csv(path, usecols=["game_id", "starting_goalie"])
        started = {(gid, norm(str(name))) for gid, name in zip(teams["game_id"], teams["starting_goalie"])}
        rows["relieved"] = rows.groupby(["game", "team"])["toi"].transform("sum") - rows["toi"] >= RELIEVED
        went_in = _went_in(y)
        rows["scored"] = [went_in.get(key, []) for key in zip(rows["game"], rows["player"])]
        frames.append(rows[[key in started for key in zip(rows["game"], rows["name"])]])
    if not frames:
        return {"avg": None, "goalies": {}}
    starts = pd.concat(frames, ignore_index=True).sort_values(["date", "game"])
    by_name = {name: part.tail(GOALIE_STARTS) for name, part in starts.groupby("name")}
    # Until someone has started this season, last season's average stands in.
    avg = next(part[["sa", "ga"]].mean().round(2) for part in reversed(frames) if len(part))
    return {"avg": avg.tolist(), "goalies": {
        name: [[r.date, r.opp, int(r.home), int(r.sa), int(r.ga), round(float(r.ps), 2), int(r.game), round(r.toi / 60), int(r.relieved), r.scored]
               for r in by_name.get(norm(name), starts.head(0)).itertuples()] for name in sorted(names)}}


def _rest(logs: pd.DataFrame, today: str) -> dict:
    """Days since each team's last game before today (1 = played yesterday)."""
    last = logs.loc[logs["date"] < today].groupby("team")["date"].max()
    t = pd.Timestamp(today)
    return {team: int((t - pd.Timestamp(d)).days) for team, d in last.items()}


def _hits(part: pd.DataFrame) -> dict:
    return {key: int((part[stat] >= k).sum()) for key, stat, k in BOARD_PROPS}


def _dressing(lineups: dict, logs: pd.DataFrame) -> dict:
    """{team: skater ids priced tonight}: its posted DailyFaceoff lineup, or, for a team without one,
    the skaters who dressed in its latest game this season (not everyone who has played for it:
    scratched, injured and reassigned players stay unpriced)."""
    out = {}
    for pid, lu in lineups.items():
        out.setdefault(lu["team"], set()).add(pid)
    cur = logs[logs["prev"] == 0]
    last = cur.groupby("team")["game_id"].transform("max")
    for team, part in cur[cur["game_id"] == last].groupby("team"):
        out.setdefault(team, set(part["player_id"]))
    return out


def _calibrated(feats: pd.DataFrame, fair: pd.DataFrame, today: str) -> pd.DataFrame:
    """CAL arms: shift tonight's fair probabilities by the per-market logit shift fitted on the
    last pm.CAL_WINDOW graded regular-season player-games before today (prereg_props_calib.json)."""
    graded = feats["shots"].notna() & ((feats["game_id"] // 10000) % 100 == 2)
    y = pm.outcomes(feats[graded], BOARD_PROPS)
    sh = pm.calibration_shifts(feats.loc[graded, "date"], fair[graded], y, [today], props=BOARD_PROPS).iloc[0].to_dict()
    out = fair.copy()
    out.loc[~graded] = pm.apply_shifts(fair[~graded], sh)
    return out


def build(today=None) -> tuple[dict, dict, pd.DataFrame]:
    """The board, what its opened rows share, and every game its skaters have played."""
    today = str(today or today_local())
    logs = load_logs()
    if logs.empty:
        raise RuntimeError("no skater game logs")
    logs = logs.sort_values(["date", "game_id"])
    latest = logs.groupby("player_id").tail(1).set_index("player_id")
    id_by_name = _ids_by_name(latest)
    lineups = _lineups(id_by_name)
    games, xg, odds = _slate(today)
    ratings = read_json(public_path("goalie_ratings.json"), {}) or {}
    rest = _rest(logs, today)
    props_raw = (read_json(pipeline_path("player_props.json"), {}) or {}).get("games", {})

    # Who is listed: current lineups plus anyone who has played this season.
    cur_ids = set(logs.loc[logs["prev"] == 0, "player_id"])
    ids = sorted(set(lineups) | cur_ids)
    team_of = {pid: (lineups[pid]["team"] if pid in lineups else latest.at[pid, "team"]) for pid in ids if pid in latest.index}

    dressing = _dressing(lineups, logs)
    starts = skater_log.starts()
    # Tonight rows for slate skaters.
    tonight, game_rows = [], []
    for g in games:
        gid, home, away = int(g["id"]), g.get("homeTeamAbbrev"), g.get("awayTeamAbbrev")
        hx, ax = xg.get(gid, (None, None))
        o = odds.get(str(gid), {})
        game_rows.append({"id": gid, "start": g.get("startTimeUTC"), "state": g.get("gameState"),
                          "day": skater_log.is_day(starts.get(gid)), "home": home, "away": away,
                          "home_xg": None if pd.isna(hx) else round(float(hx), 2),
                          "away_xg": None if pd.isna(ax) else round(float(ax), 2),
                          "total": o.get("total_line"), "priced": str(gid) in props_raw,
                          "goalies": {"home": _goalie(g.get("homeGoalieConfirmed"), g.get("homeGoalieStatus"), ratings),
                                      "away": _goalie(g.get("awayGoalieConfirmed"), g.get("awayGoalieStatus"), ratings)},
                          "rest": {"home": rest.get(home), "away": rest.get(away)}})
        for pid, t in team_of.items():
            if t not in (home, away) or pid not in dressing.get(t, ()):
                continue
            last = latest.loc[pid]
            tonight.append({"game_id": gid, "date": today, "player_id": pid, "name": last["name"], "team": t,
                            "opp": away if t == home else home, "home": int(t == home), "pos": last["pos"],
                            "team_xg": hx if t == home else ax})
    frame = logs.copy()
    if tonight:
        tn = pd.DataFrame(tonight)
        for c in ["toi"] + pm.STATS:
            tn[c] = np.nan
        frame = pd.concat([frame, tn], ignore_index=True)
    prior, shift, shrink = pm.ARMS[ARM]
    feats = pm.pregame_features(frame, prior=prior, shrink=shrink)
    fair = pm.fair_probs(feats, BOARD_PROPS)
    if shift:
        fair = _calibrated(feats, fair, today)
    feats = pd.concat([feats, fair.add_prefix("fair_")], axis=1)
    tonight_feats = feats[feats["shots"].isna()].set_index("player_id") if tonight else pd.DataFrame()

    # Book lookup by (game, normalized name).
    book_idx = {}
    for gid, g in props_raw.items():
        for name, entry in (g.get("players") or {}).items():
            book_idx[(int(gid), norm(name))] = entry

    by_player = {pid: part for pid, part in logs.groupby("player_id")}
    slate_ids = set(tonight_feats.index) if len(tonight_feats) else set()
    hist = skater_log.load(logs, starts)
    by_player_hist = {pid: part for pid, part in hist[hist["player_id"].isin(slate_ids)].groupby("player_id")}
    players = []
    for pid in ids:
        part = by_player.get(pid)
        if part is None or pid not in team_of:
            continue
        last = latest.loc[pid]
        recent = part.tail(LOG_GAMES)
        lu = lineups.get(pid, {})
        cur, prev = part[part["prev"] == 0], part[part["prev"] == 1]
        p = {
            "id": int(pid), "name": last["name"], "team": team_of[pid], "pos": last["pos"],
            "unit": lu.get("unit"), "pp": lu.get("pp"), "move": lu.get("move"),
            "mates": [int(m) for m in lu.get("mates", [])],
            "gp": int(len(cur)), "gp_prev": int(len(prev)),
            "cur": _hits(cur), "prev": _hits(prev),
            "log": [[r.date, r.opp, int(r.home), round(float(r.toi), 1), int(r.goals), int(r.assists),
                     int(r.shots), int(r.pp_points), int(r.prev), _int(getattr(r, "attempts", None)), int(r.game_id)]
                    for r in recent.itertuples()],
        }
        if pid in tonight_feats.index:
            f = tonight_feats.loc[pid]
            vs = by_player_hist.get(pid)
            if vs is not None:
                vs = vs[vs["opp"] == f["opp"]].tail(VS_GAMES)
                p["vs"] = {"n": int(len(vs)), **_hits(vs)}
            p.update({"game": int(f["game_id"]), "opp": f["opp"], "home": int(f["home"]),
                      "toi": round(float(f["toi_exp"]), 1),
                      "fair": {key: round(float(f[f"fair_{key}"]), 4) for key, _, _ in BOARD_PROPS},
                      "proj": {cat: round(float(f[col]), 2) for cat, col in PROJ.items()},
                      "book": _book(book_idx.get((int(f["game_id"]), norm(last["name"]))))})
        players.append(p)

    gamestats = read_season_csv("gamestats", path=pipeline_path(season_file("gamestats")), game_types=None)
    allowed = _allowed(gamestats, logs, _tri_by_name())
    board = {
        "generated_at": utc_now_iso(), "season": SEASON_ID, "prev_season": PREV_SEASON_ID,
        "slate_date": today, "log_games": LOG_GAMES,
        "props": [{"key": k, "label": LABELS[k], "stat": s, "k": n} for k, s, n in BOARD_PROPS],
        "games": game_rows, "players": players,
        "allowed": {tri: {stat: cells[0][:2] for stat, cells in d.items() if cells[0] and stat not in TEAM_ALLOWED}
                    for tri, d in allowed["teams"].items()},
        "teams": {},  # empty, like the detail file's `players`: pages opened before 2026-12-30 read them and would fail without
        "book_source": "bovada" if props_raw else None,
        "book_fetched_at": (read_json(pipeline_path("player_props.json"), {}) or {}).get("fetched_at"),
    }
    chart = _lineup_chart(id_by_name)
    detail = {"generated_at": board["generated_at"], "slate_date": today, "players": {},
              "lineups": chart, "units": line_units.build(chart, logs), "allowed": allowed,
              "starts": _starts({g["name"] for row in game_rows for g in row["goalies"].values() if g})}
    return board, detail, hist


def main():
    # Only the build stamp changed: keep the old file so an hourly run without news commits nothing.
    new_board, new_detail, games = build()
    board = keep_if_unchanged(read_json(OUT_FILE), new_board, keys={"generated_at"})
    atomic_write_json(OUT_FILE, board, min_items=1, indent=None, separators=(",", ":"),
                      validator=lambda d: None if d["players"] else "no players")
    detail = keep_if_unchanged(read_json(DETAIL_FILE), new_detail, keys={"generated_at"})
    atomic_write_json(DETAIL_FILE, detail, min_items=1, indent=None, separators=(",", ":"),
                      validator=lambda d: None if d["lineups"] else "no lineups")
    n_logs = skater_log.write([p["id"] for p in board["players"]], games)
    n_slate = sum(1 for p in board["players"] if "game" in p)
    n_book = sum(1 for p in board["players"] if p.get("book"))
    print(f"  props board: {len(board['players'])} skaters, {n_slate} on tonight's slate, {n_book} with book prices, "
          f"{n_logs} game logs changed")
    return {"status": "ok", "rows_written": len(board["players"])}


if __name__ == "__main__":
    main()
