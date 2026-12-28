"""predict_games.py - builds predictions_detailed.csv (data contract v2).

One row per game in upcoming_games.json (today and tomorrow, NHL local
date).  The column contract (types, nullability, units) is documented in
pipeline/CONTRACT.md; pipeline/validate_outputs.py enforces it before a
commit.

Pipeline for one game
---------------------
1. Status.  A game that has started (start_time_utc <= now, or gameState
   not FUT/PRE) is never predicted.  If a pregame v2 row of THIS season
   exists it is frozen: only its model outputs (FROZEN_COLUMNS) are kept.
   Otherwise the row is written with prediction_status
   'no_pregame_prediction' and no win %, EV or wager.
2. Context (every run, frozen or not): season-scoped records, special
   teams, schedule fatigue, goalie lines and status - see season_context.py.
   Nothing falls back to a placeholder: empty means "no data yet", and
   previous-season values only appear in *_prev columns (context_season).
3. Model (pregame only): ml_predict (logistic + Elo, v5) with rest from
   the full club schedule, the lineup term from lineup_adjust (both sides
   must pass its coverage gate), then market.price_game: de-vigged market,
   logit blend, EV as a FRACTION of the stake, and the proven-edge gate that
   decides whether units are shown.  goal_model turns the published
   probability into xG and the 'why this pick' breakdown, whose parts add up
   to the displayed win % and xG.
4. Edge check: a +EV tag is priced again with every unconfirmed goalie and
   day-to-day skater going against it; one that dies is put on hold (edge_check).
"""
from __future__ import annotations

import csv
import json
import math
import os
import re
import sys
import time
from dataclasses import dataclass, field, replace
from datetime import datetime, timezone

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import pandas as pd  # noqa: E402

import goal_model  # noqa: E402
import market  # noqa: E402
from bu.lineup.crosswalk import OUT_STATUSES  # noqa: E402
from bu.sim.live import COLUMNS as SIM_COLUMNS  # noqa: E402
from bu.sim.state import norm_name  # noqa: E402
from features import BU_COLUMNS  # noqa: E402
from ml_predict import bu_mode  # noqa: E402
import season_context as SC  # noqa: E402
from season import (SEASON_ID, PREV_SEASON_ID, PREV_START_YEAR, read_season_csv, today_local,  # noqa: E402
                    game_type_of)

REPO_ROOT = os.path.dirname(SCRIPT_DIR)
PRED_PATHS = [os.path.join(REPO_ROOT, "data", "predictions_detailed.csv"),
              os.path.join(REPO_ROOT, "public", "data", "predictions_detailed.csv")]
LAST_UPDATED_PATHS = [os.path.join(REPO_ROOT, "data", "last_updated.json"),
                      os.path.join(REPO_ROOT, "public", "data", "last_updated.json")]
PUBLIC_DATA = os.path.join(REPO_ROOT, "public", "data")

SCHEMA_VERSION = 2

# Win-% engine (bu/sim/prereg_primary.json): 'sim' publishes the game simulator's own win % as
# the model probability (before the unchanged market blend); 'logit' the logit game model.
# Rollback without a code change: repository variable PONYXG_WINPCT=logit.
WINPCT_ENV = "PONYXG_WINPCT"
WINPCT_MODES = ("sim", "logit")
PROB_FLOOR, PROB_CEIL = 0.03, 0.97      # the same numerical guard as ml_predict

STATUS_PREGAME = "pregame"
STATUS_FROZEN = "frozen"
STATUS_NO_PREGAME = "no_pregame_prediction"
STATUS_NO_MODEL = "no_model"
PREDICTED_STATUSES = (STATUS_PREGAME, STATUS_FROZEN)

STARTED_STATES = {"LIVE", "CRIT", "FINAL", "OFF"}

SIDES = ("home", "away")

# Model outputs: computed once before puck drop, frozen byte-for-byte after.
FROZEN_COLUMNS = [
    "predicted_at", "model_version", "preseason_prior",
    "home_model_win_pct", "away_model_win_pct", "home_win_pct", "away_win_pct",
    "home_model_odds", "away_model_odds", "home_blend_odds", "away_blend_odds",
    "home_vegas_odds", "away_vegas_odds", "home_vegas_win_pct", "away_vegas_win_pct",
    "blend_weight", "home_ev", "away_ev", "ev_gated", "bet_side", "units", "wager_recommendation",
    "gate_reason", "market_source", "market_fetched_at",
    "home_xg", "away_xg", "expected_total", "home_xg_explained", "away_xg_explained",
    "home_wp_breakdown", "pick_summary", "confidence_grade", "confidence_note",
    "home_model_goalie", "away_model_goalie",
    "home_lineup_score", "away_lineup_score", "home_lineup_matched", "away_lineup_matched",
    "total_line", "total_over", "total_under",
    "home_puckline", "away_puckline", "home_puckline_spread", "away_puckline_spread",
    "home_1p_ml", "away_1p_ml", "home_three_way", "away_three_way", "three_way_tie",
    # Shadows (schema v2.1, additive, not displayed): see shadow_outputs()
    "bu_shadow_home_win_pct", "f1_shadow_model_win_pct", "f1_shadow_home_win_pct",
    # Game simulator (schema v2.2, additive): every market we have odds for, see sim_outputs()
] + SIM_COLUMNS + [
    # Win-% engine (schema v2.3, additive): which engine made home_model_win_pct, and the logit
    # game model's own model-only / blended home win % and total, logged every run (rollback shadow)
    "winpct_engine", "logit_model_win_pct", "logit_home_win_pct", "logit_expected_total",
    # Totals-anchor forward test (schema v2.5, additive, not displayed; bu/sim/prereg_totals_forward.json):
    # each candidate expected total's over / push / under on the posted line (bu/sim/totals_test.py)
    "totals_test",
    # Edge check (schema v2.6, additive): the unconfirmed players tonight's +EV tag hangs on, see edge_check()
    "edge_check",
]


def _side_cols(*names):
    return [f"{s}_{n}" for n in names for s in SIDES]


# Display context: recomputed on every run, frozen rows included.
CONTEXT_COLUMNS = (
    ["schema_version", "season_id", "game_type", "nhl_game_id", "game_id", "game_date", "start_time_utc",
     "game_start_time", "game_state", "prediction_status", "context_season",
     "home_team", "away_team", "home_abbrev", "away_abbrev"]
    + _side_cols("gp")
    + _side_cols("l7", "l7_n", "l7_label", "l7_games")
    + _side_cols("h2h_record", "h2h_prev") + ["h2h_gp", "h2h_prev_gp"]
    + _side_cols("loc_record", "loc_gp")
    + _side_cols("pp_rank", "pk_rank", "pp_pct", "pk_pct", "pp_opps", "pk_opps",
                 "pp_rank_prev", "pk_rank_prev")
    + _side_cols("rest_days", "is_b2b", "games_in_last_4", "games_in_last_6", "games_in_last_9",
                 "road_trip_game_n")
    + _side_cols("starter", "goalie_confirmed", "goalie_status", "goalie_status_source", "goalie_status_at",
                 "goalie_stats", "goalie_stats_cur", "goalie_stats_prev", "goalie_cur_gp", "goalie_po",
                 "gsax", "gsax_total", "gsax_pct", "starter_vs_opp", "starter_vs_opp_gp")
    + _side_cols("news", "lineup")
)

N_IDENTITY = 15   # schema_version .. away_abbrev
COLUMNS = CONTEXT_COLUMNS[:N_IDENTITY] + FROZEN_COLUMNS + CONTEXT_COLUMNS[N_IDENTITY:]

FACTOR_SHORT = {
    "home_ice": "home ice", "strength_5v5": "5v5 strength", "special_teams": "special teams",
    "goaltending": "goaltending", "rest": "rest", "lineup": "lineups & injuries",
    "lineup_goalie": "lineup & starter",
    "market": "betting market", "other": "other factors",
}


# ── small helpers ────────────────────────────────────────────────────────────

def blank(v):
    return v is None or (isinstance(v, float) and math.isnan(v)) or str(v).strip() in ("", "nan", "None")


def fmt(v):
    """CSV cell text: '' for None/NaN, 'True'/'False' for bools."""
    if blank(v):
        return ""
    if isinstance(v, bool):
        return "True" if v else "False"
    if isinstance(v, (dict, list)):
        return json.dumps(v)
    return str(v)


def prob_to_odds(prob):
    """Fair American odds of a probability ('' when undefined)."""
    if prob is None or not 0 < prob < 1:
        return ""
    if abs(prob - 0.5) < 1e-12:
        return "+100"
    odds = -(prob / (1 - prob)) * 100 if prob > 0.5 else ((1 - prob) / prob) * 100
    return f"+{int(round(odds))}" if odds > 0 else f"{int(round(odds))}"


def relabel_fair_odds(row):
    """Rows frozen before *_blend_odds existed stored the BLENDED fair line in
    *_model_odds.  Relabel it (no prediction changes): the old value becomes
    *_blend_odds and *_model_odds is re-derived from the model-only %."""
    for side in SIDES:
        if row.get(f"{side}_blend_odds") not in (None, ""):
            continue
        try:
            pm = float(row.get(f"{side}_model_win_pct"))
            pb = float(row.get(f"{side}_win_pct"))
        except (TypeError, ValueError):
            continue
        row[f"{side}_blend_odds"] = prob_to_odds(pb / 100)
        row[f"{side}_model_odds"] = prob_to_odds(pm / 100)


def convert_to_central(start):
    """Legacy display clock ('07:00 PM', US Central)."""
    if start is None:
        return ""
    try:
        from zoneinfo import ZoneInfo
        return start.astimezone(ZoneInfo("America/Chicago")).strftime("%I:%M %p")
    except Exception:
        return ""


def round_to_sum(values, target, nd):
    """Round ``values`` to ``nd`` decimals so that they add up exactly to
    round(target, nd) (largest-remainder method)."""
    scale = 10 ** nd
    raw = [v * scale for v in values]
    floors = [math.floor(x) for x in raw]
    diff = int(round(target * scale)) - sum(floors)
    order = sorted(range(len(raw)), key=lambda i: raw[i] - floors[i], reverse=True)
    if diff >= 0:
        for i in order[:diff]:
            floors[i] += 1
    else:
        for i in order[::-1][:(-diff)]:
            floors[i] -= 1
    return [f / scale for f in floors]


def _logit(p):
    p = min(max(float(p), 1e-6), 1 - 1e-6)
    return math.log(p / (1 - p))


def price_of(v):
    """American price from odds.json (None unless a real line: |x| >= 100)."""
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if abs(x) >= 100 else None


def winpct_mode(sim=None) -> str:
    """'sim' or 'logit': the PONYXG_WINPCT variable, else the engine the pre-registered
    comparison promoted (``primary.winpct`` in the simulator's parameters), else 'logit'."""
    v = (os.environ.get(WINPCT_ENV) or "").strip().lower()
    if v in WINPCT_MODES:
        return v
    prim = (getattr(sim, "params", None) or {}).get("primary") or {}
    return prim.get("winpct") if prim.get("winpct") in WINPCT_MODES else "logit"


def sim_total_mode(sim=None) -> str:
    """'sim' when the pre-registered totals rule chose the simulator's own expected total."""
    prim = (getattr(sim, "params", None) or {}).get("primary") or {}
    return "sim" if prim.get("total") == "sim" else "gm"


# ── inputs ───────────────────────────────────────────────────────────────────

@dataclass
class Inputs:
    now: datetime
    schedule: list
    club_games: dict = field(default_factory=dict)       # TRI -> normalized games (all types)
    standings_gp: dict = field(default_factory=dict)     # TRI -> current RS GP
    st_table: dict = field(default_factory=dict)         # TRI -> special_teams_table row
    st_prev: dict = field(default_factory=dict)          # TRI -> previous-season ranks
    hist_gamestats: object = None                        # DataFrame for previous-season H2H
    goalie_lines: dict = field(default_factory=dict)     # name -> {cur, prev}
    goalie_po: dict = field(default_factory=dict)        # name -> career playoff display
    goalie_ratings: dict = field(default_factory=dict)
    odds: dict = field(default_factory=dict)
    lineups: dict = field(default_factory=dict)
    news: dict = field(default_factory=dict)
    injuries: dict = field(default_factory=dict)         # TRI -> [{name, status}]
    positions: dict = field(default_factory=dict)        # (TRI, normalised name) -> position, rated skaters
    dfo_goalies: dict = field(default_factory=dict)
    team_goalies: dict = field(default_factory=dict)     # TRI -> roster goalies
    existing: dict = field(default_factory=dict)         # key -> previous CSV row
    ml: object = None
    shadow: object = None                                # F1 rollback shadow MLPredictor (xG v1 inputs)
    nofin: object = None                                 # joint model without FIN (shadow.rapm), lazy; False = unavailable
    sim: object = None                                   # bu.sim.live.SimServer (game simulator)
    sim_stats: dict = field(default_factory=lambda: {"games": 0, "seconds": 0.0})
    lineup_adj: object = None
    gate_state: dict = None
    tiers: list = field(default_factory=list)
    starter_lookup: dict = field(default_factory=dict)
    full_names: dict = field(default_factory=dict)       # TRI -> 'Toronto Maple Leafs'
    vs_opp: object = None                                # callable(name, tri, opp_tri) -> dict | None


def goalie_percentiles(goalie_ratings):
    vals = sorted(((n, d.get("gsax_per_game", 0) or 0) for n, d in goalie_ratings.items()), key=lambda x: x[1])
    n = len(vals)
    return {name: ((i / (n - 1)) * 100 if n > 1 else 50) for i, (name, _) in enumerate(vals)}


def goalie_rating_key(goalie_ratings, name):
    """The goalie_ratings key for ``name``, ignoring accents and punctuation
    (DailyFaceoff 'Leevi Merilainen' vs NHL 'Leevi Meriläinen')."""
    if not name or not goalie_ratings:
        return None
    if name in goalie_ratings:
        return name
    n = norm_name(name)
    return next((k for k in goalie_ratings if norm_name(k) == n), None)


def existing_key(row):
    gid = str(row.get("nhl_game_id") or "").split(".")[0]
    return gid if gid.isdigit() and len(gid) == 10 else row.get("game_id")


def load_existing_predictions(path=PRED_PATHS[0]):
    out = {}
    try:
        with open(path, newline="") as f:
            for row in csv.DictReader(f):
                out[existing_key(row)] = row
                if row.get("game_id"):
                    out.setdefault(row["game_id"], row)
    except FileNotFoundError:
        pass
    return out


# ── status (A2) ──────────────────────────────────────────────────────────────

def has_started(game, now):
    start = SC.parse_utc(game.get("startTimeUTC"))
    state = (game.get("gameState") or "FUT").upper()
    return state in STARTED_STATES or (start is not None and now >= start)


def freezable(row):
    """A previous row may be frozen only if it is a v2 pregame prediction of
    THIS season (legacy rows and other seasons are never frozen)."""
    if not row:
        return False
    return (str(row.get("schema_version") or "").split(".")[0] == str(SCHEMA_VERSION)
            and str(row.get("season_id") or "").split(".")[0] == SEASON_ID
            and row.get("prediction_status") in PREDICTED_STATUSES
            and not blank(row.get("home_win_pct")))


def game_status(game, existing_row, now):
    """'predict', 'freeze' or 'no_pregame' for one scheduled game."""
    if not has_started(game, now):
        return "predict"
    return "freeze" if freezable(existing_row) else "no_pregame"


def find_existing(game, existing):
    legacy = legacy_game_id(game)
    return existing.get(str(game.get("id"))) or existing.get(legacy)


def legacy_game_id(game):
    return f"{game_date_of(game)}-{game['awayTeam']}-{game['homeTeam']}"


def game_date_of(game):
    return game.get("gameDate") or str(game.get("startTimeUTC", ""))[:10]


# ── context ──────────────────────────────────────────────────────────────────

def _goalie_for(game, side, inp):
    """(name, sched_status, sched_source) of the projected starter."""
    name = game.get(f"{side}GoalieConfirmed")
    status = game.get(f"{side}GoalieStatus")
    source = game.get(f"{side}GoalieSource")
    if not name:
        roster = inp.team_goalies.get(game.get(f"{side}TeamAbbrev")) or []
        if roster:
            return roster[0], "Unconfirmed", ""
        return "", "", ""
    return name, status or "Unconfirmed", source or ""


def _dfo_entry(inp, tri, game_date):
    full = inp.full_names.get(tri, "")
    return inp.dfo_goalies.get(f"{full}_{game_date}") if full else None


def build_context(game, inp, existing_row=None):
    """Display context for one game (see CONTRACT.md).  Never placeholders."""
    now = inp.now
    home, away = game["homeTeam"], game["awayTeam"]
    h_tri, a_tri = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    gd = game_date_of(game)
    gtype = game_type_of(game.get("id")) or f"{int(game.get('gameType') or 2):02d}"
    start = SC.parse_utc(game.get("startTimeUTC"))
    ctx = {
        "schema_version": SCHEMA_VERSION, "season_id": SEASON_ID, "game_type": gtype,
        "nhl_game_id": game.get("id"), "game_id": legacy_game_id(game), "game_date": gd,
        "start_time_utc": SC.iso_z(start), "game_start_time": convert_to_central(start),
        "game_state": game.get("gameState") or "FUT",
        "home_team": home, "away_team": away, "home_abbrev": h_tri, "away_abbrev": a_tri,
    }
    prev_used = False
    games = {s: inp.club_games.get(t, []) for s, t in (("home", h_tri), ("away", a_tri))}
    for side, tri, team, opp_tri, opp in (("home", h_tri, home, a_tri, away), ("away", a_tri, away, h_tri, home)):
        g = games[side]
        # GP before this game, from the club schedule; standings (which also
        # count a game in progress or finished tonight) only as a fallback.
        gp = SC.games_played(g, tri, gd, before_start=start) if g else inp.standings_gp.get(tri, 0)
        ctx[f"{side}_gp"] = int(gp)
        ln = SC.last_n(g, tri, gd, gtype, starter_lookup=inp.starter_lookup, common_name=team,
                       before_start=start)
        ctx[f"{side}_l7"] = ln["record"]
        ctx[f"{side}_l7_n"] = ln["n"]
        ctx[f"{side}_l7_label"] = ln["label"]
        ctx[f"{side}_l7_games"] = ln["games"]
        rec, n = SC.location_record(g, tri, gd, at_home=(side == "home"), before_start=start)
        ctx[f"{side}_loc_record"], ctx[f"{side}_loc_gp"] = rec, n
        st = inp.st_table.get(tri) or {}
        ctx[f"{side}_pp_rank"] = st.get("pp_rank")
        ctx[f"{side}_pk_rank"] = st.get("pk_rank")
        ctx[f"{side}_pp_pct"] = st.get("pp_pct")
        ctx[f"{side}_pk_pct"] = st.get("pk_pct")
        ctx[f"{side}_pp_opps"] = st.get("pp_opps") if st.get("pp_opps") else None
        ctx[f"{side}_pk_opps"] = st.get("pk_opps") if st.get("pk_opps") else None
        if st.get("pp_rank") is None:
            prev = inp.st_prev.get(tri) or {}
            ctx[f"{side}_pp_rank_prev"] = prev.get("pp_rank")
            ctx[f"{side}_pk_rank_prev"] = prev.get("pk_rank")
            prev_used |= prev.get("pp_rank") is not None
        fat = SC.fatigue(g, tri, game.get("id"), gd)
        for k in ("rest_days", "is_b2b", "games_in_last_4", "games_in_last_6", "games_in_last_9",
                  "road_trip_game_n"):
            ctx[f"{side}_{k}"] = fat[k]
        ctx[f"_{side}_model_rest"] = fat["model_rest_days"]

        # goalies
        name, sched_status, sched_source = _goalie_for(game, side, inp)
        status, source, at = SC.resolve_goalie_status(
            name, sched_status, sched_source, _dfo_entry(inp, tri, gd), inp.news.get(tri, []), gd,
            SC.opponent_terms(opp, opp_tri, inp.full_names.get(opp_tri, "")), now,
            not_before=SC.previous_start(g, tri, start))
        if existing_row and existing_row.get(f"{side}_goalie_confirmed") == name \
                and existing_row.get(f"{side}_goalie_status") == status \
                and existing_row.get(f"{side}_goalie_status_source") == source \
                and existing_row.get(f"{side}_goalie_status_at"):
            at = existing_row[f"{side}_goalie_status_at"]   # unchanged status: keep its first time
        ctx[f"{side}_starter"] = f"{name} ({status})" if name else ""
        ctx[f"{side}_goalie_confirmed"] = name
        ctx[f"{side}_goalie_status"] = status if name else "Unconfirmed"
        ctx[f"{side}_goalie_status_source"] = source if name else ""
        ctx[f"{side}_goalie_status_at"] = at if name and source else ""
        cur, prev_line, cur_gp = SC.goalie_lines(inp.goalie_lines, name)
        ctx[f"{side}_goalie_stats"] = cur
        ctx[f"{side}_goalie_stats_cur"] = cur
        ctx[f"{side}_goalie_stats_prev"] = prev_line
        ctx[f"{side}_goalie_cur_gp"] = cur_gp if name else None
        prev_used |= bool(prev_line)
        ctx[f"{side}_goalie_po"] = (inp.goalie_po.get(name) or "") if (gtype == "03" and name) else ""
        gkey = goalie_rating_key(inp.goalie_ratings, name)
        gr = inp.goalie_ratings.get(gkey) if gkey else None
        ctx[f"{side}_gsax"] = round(gr.get("gsax_per_game", 0) or 0, 3) if gr else None
        ctx[f"{side}_gsax_total"] = round(gr["gsax_total"], 3) if gr and gr.get("gsax_total") is not None else None
        ctx[f"{side}_gsax_pct"] = round(inp._gsax_pct.get(gkey, 50), 1) if gr else None
        vs = inp.vs_opp(name, tri, opp_tri) if (name and inp.vs_opp) else None
        ctx[f"{side}_starter_vs_opp_gp"] = vs.get("vs_opp_gp") if vs else None
        ctx[f"{side}_starter_vs_opp"] = vs if (vs and vs.get("record")) else None
        ctx[f"{side}_news"] = inp.news.get(tri, [])
        ctx[f"{side}_lineup"] = inp.lineups.get(tri, {})

    hr, ar, n = SC.head_to_head(games["home"], h_tri, a_tri, gd, before_start=start)
    ctx["home_h2h_record"], ctx["away_h2h_record"], ctx["h2h_gp"] = hr, ar, n
    # gamestats has one row per team per game, so the home team's rows vs
    # this opponent cover the meetings at both venues.
    hp, ap, npv = SC.head_to_head_from_gamestats(inp.hist_gamestats, home, away, PREV_START_YEAR) \
        if inp.hist_gamestats is not None else ("", "", 0)
    ctx["home_h2h_prev"], ctx["away_h2h_prev"], ctx["h2h_prev_gp"] = hp, ap, (npv or None)
    prev_used |= bool(hp)
    ctx["context_season"] = PREV_SEASON_ID if prev_used else ""
    return ctx


# ── model (A10 / A11) ────────────────────────────────────────────────────────

def lineup_names(lineup):
    names = []
    for key in ("f1", "f2", "f3", "f4", "d1", "d2", "d3"):
        for p in (lineup or {}).get(key) or []:
            if isinstance(p, dict) and p.get("name"):
                names.append(p["name"])
    return names


# ── availability: players ruled out after the DFO lineup page was written ─────
# Every lineup consumer (simulator / RAPM term, fast-track lineup, lineup_adjust, the site's
# Lines tab) drops a projected skater whose ``injuryStatus`` is out, so the ESPN injury report
# and the DFO news feed are folded into that one field before anything reads the lineups.

ESPN_OUT = ("out", "injured reserve", "suspension", "suspended")
NEWS_OUT = re.compile(
    r"\b(?:will not|won't|is not expected to|not expected to|isn't expected to|will be unable to) "
    r"(?:play|dress|suit up|be in the lineup|be available)\b"
    r"|\b(?:is|will be|has been ruled|was ruled|been ruled) out\b|\bwill miss\b", re.I)
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")


def _ts(s):
    try:
        t = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        return None


def news_rules_out(item, game_date) -> bool:
    """True when a DFO news item says the player misses the game on ``game_date``: it names that
    weekday (written at most six days ahead), or names no day and is dated the game day."""
    text = str(item.get("news") or "")
    if not NEWS_OUT.search(text):
        return False
    try:
        gd, nd = datetime.fromisoformat(game_date).date(), datetime.fromisoformat(str(item.get("date"))[:10]).date()
    except (TypeError, ValueError):
        return False
    named = [d for d in WEEKDAYS if re.search(rf"\b{d}\b", text, re.I)]
    if named:
        return WEEKDAYS[gd.weekday()] in named and 0 <= (gd - nd).days <= 6
    return nd == gd


def reported_out(injuries, news, game_date):
    """{normalised name: (source, reported at)} of one team's players ESPN lists Out / IR /
    suspended, or whose latest DFO news item rules them out of the game on ``game_date``."""
    out, latest = {}, {}
    for n in sorted(news or [], key=lambda x: x.get("timestamp") or x.get("date") or ""):
        latest[norm_name(n.get("player"))] = n
    for name, n in latest.items():
        if game_date and news_rules_out(n, game_date):
            out[name] = ("DFO news", _ts(n.get("timestamp") or n.get("date")))
    for i in injuries or []:
        if str(i.get("status") or "").strip().lower() in ESPN_OUT:
            out[norm_name(i.get("name"))] = ("ESPN " + str(i.get("status")), _ts(i.get("date")))
    return out


def mark_unavailable(lineups, injuries, news, game_dates):
    """Set ``injuryStatus = 'out'`` on projected skaters ``reported_out`` of the team's next game
    (``game_dates``: TRI -> date).  A beat-writer projection published after that report wins
    (the player is back); a 'Last Game' lineup never does.  Returns {TRI: [(name, source)]}."""
    marked = {}
    for tri, lu in (lineups or {}).items():
        if not isinstance(lu, dict):
            continue
        projected_at = None if str(lu.get("lineup_source") or "").startswith("Last Game") else _ts(lu.get("updated_at"))
        out = reported_out(injuries.get(tri), news.get(tri), game_dates.get(tri))
        for key, grp in lu.items():
            if not isinstance(grp, list) or not re.fullmatch(r"[fd]\d", str(key)):
                continue
            for p in grp:
                hit = out.get(norm_name(p.get("name"))) if isinstance(p, dict) else None
                if not hit or str(p.get("injuryStatus") or "").lower() == "out":
                    continue
                if projected_at and hit[1] and projected_at > hit[1]:
                    continue
                p["injuryStatus"] = "out"
                marked.setdefault(tri, []).append((p.get("name"), hit[0]))
    return marked


def lineup_term(game, inp):
    """(logit, detail) from lineup_adjust, or (0.0, None) when either side
    fails the coverage gate (then the factor is 1.0 for both teams)."""
    if inp.lineup_adj is None:
        return 0.0, None
    h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    try:
        r = inp.lineup_adj.adjust(h, a, lineup_names(inp.lineups.get(h)), lineup_names(inp.lineups.get(a)),
                                  injured=inp.injuries)
    except Exception as e:
        print(f"  [WARN] lineup adjust {a}@{h}: {e}")
        return 0.0, None
    if not r:
        return 0.0, None
    return float(r["logit"]), r


def fasttrack_lineup(game, inp, ml=None):
    """F1 lineup features ({'d_lineup', 'home': {...}, 'away': {...}}) for a
    model that uses them, or None.  Never raises: a failure means a neutral
    lineup term (d_lineup = 0), recorded in the log.  ``ml`` defaults to the
    live model (the F1 rollback shadow passes its own predictor)."""
    ml = inp.ml if ml is None else ml
    if not getattr(ml, "uses_lineups", False):
        return None
    h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    try:
        return ml.lineup_features(h, a, game_date_of(game), inp.lineups.get(h), inp.lineups.get(a),
                                  injured=inp.injuries)
    except Exception as e:
        print(f"  [WARN] fast-track lineup {a}@{h}: {e}")
        return None


def load_shadow(ml, gs=None, goalie_ratings=None, key="f1"):
    """A rollback model named in the live model's meta, or None.  ``key``: ``f1`` (the replaced
    F1 model and the xG inputs it was trained on) or ``rapm`` (the joint model without the FIN
    term, on the live inputs: it reuses ``ml``'s game table).  Never raises."""
    spec = ((getattr(ml, "meta", None) or {}).get("shadow") or {}).get(key) or {}
    if not spec.get("model"):
        return None
    try:
        from ml_predict import MLPredictor
        xg, dedupe = spec.get("xg_inputs") or "live", spec.get("dedupe") or "event"
        same_inputs = xg == "live" and dedupe == "event" and getattr(ml, "xg_inputs", None) == "live"
        sh = MLPredictor(gs, goalie_ratings=goalie_ratings,
                         model_path=os.path.join(SCRIPT_DIR, spec["model"]),
                         meta_path=os.path.join(SCRIPT_DIR, spec.get("meta") or ""),
                         xg=xg, dedupe=dedupe, games=getattr(ml, "games", None) if same_inputs else None)
        return sh if sh.available else None
    except Exception as e:
        print(f"[WARN] {key} shadow model unavailable: {e}")
        return None


def nofin_model(inp):
    """The joint model without the FIN term (``shadow.rapm``), loaded on first use: what is
    published when the serving bundle has no FIN table for a model with ``bu_d_fin``."""
    if inp.nofin is None:
        inp.nofin = load_shadow(inp.ml, None, inp.goalie_ratings, key="rapm") or False
        if inp.nofin:
            print(f"[ML] no-FIN rollback model {inp.nofin.model_version} loaded")
    return inp.nofin or None


def bu_lineup(game, inp):
    """RAPM v2 lineup term for tonight (``ml_predict.MLPredictor.bu_features``), or None.
    Never raises; the reason for a neutral term is logged."""
    ml = inp.ml
    h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    try:
        bf = ml.bu_features(h, a, inp.lineups.get(h), inp.lineups.get(a))
    except Exception as e:
        print(f"  [WARN] RAPM lineup term {a}@{h}: {e}")
        return None
    if bf and not bf.get("bu_ok"):
        print(f"  [bu] {a}@{h}: lineup term neutral ({bf.get('reason')})")
    return bf


def bu_detail(bf):
    """``side_lineup_score`` / ``side_lineup_matched`` from the RAPM v2 term: each side's
    lineup net xG/60 minus its last-10-lineup baseline, and its DFO skaters mapped to an NHL id."""
    out = {}
    for side in SIDES:
        s = bf.get(side) or {}
        out[side] = {"dq": float(s.get("delta") or 0.0), "matched": int(s.get("n") or 0)}
    return out


def sim_lineup(game, inp, bf):
    """The lineup term with FIN for the simulator: the live model's own ``bf`` when the simulator's
    lineup source (``bu/sim/lineup_source.py``) is the game model's serving bundle, else that
    source's bundle read directly (a model without the term still gets simulated); the bundle's
    intercept (``LiveLineupTerm.intercept``: the source table's own) is added (the term's 5v5
    xGF/60 = intercept + OFF + opposing DEF)."""
    ml = inp.ml
    term = getattr(ml, "bu_term", None) if ml is not None else None
    if inp.sim is not None and hasattr(inp.sim, "lineup_term"):
        rel = ((getattr(ml, "meta", None) or {}).get("bu_lineup") or {}).get(
            "serving_bundle", "bu/lineup/out/serving_bundle.json.gz")
        path = rel if os.path.isabs(rel) else os.path.join(SCRIPT_DIR, rel)
        own = inp.sim.lineup_term({path: term} if term is not None else None)
        if own is not None and own is not term:
            term, bf = own, None
    if bf is None and term is not None:
        h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
        try:
            bf = term.features(h, a, inp.lineups.get(h), inp.lineups.get(a))
        except Exception as e:
            print(f"  [WARN] sim lineup term {a}@{h}: {e}")
            bf = None
    if bf is None or term is None:
        return bf
    c0 = getattr(term, "intercept", None)     # the term's ratings table's own intercept (v2: the covariate)
    if c0 is None:
        c0 = ((term.b.get("covariates") or {}) if hasattr(term, "b") else {}).get("intercept")
    return dict(bf, c_intercept=c0)


def _sim_rest(ctx):
    return {s: (ctx.get(f"_{s}_model_rest") if ctx.get(f"_{s}_model_rest") is not None
                else (1 if ctx.get(f"{s}_is_b2b") else None)) for s in SIDES}


def _sim_goalies(game, ctx, inp):
    """The simulator's starters: the projected goalies, or with PONYXG_SIM_GOALIE_MIX=on (off by
    default; prereg_goalie_mix.json) a start-probability mixture for a side whose starter is not
    confirmed.  Never raises."""
    out = []
    for side in SIDES:
        g = ctx.get(f"{side}_goalie_confirmed") or None
        try:
            from bu.sim import goalie_mix as GMX
            if GMX.live_enabled():
                team, gd = game.get(f"{side}Team"), game_date_of(game)
                starts = sorted((d, n) for (d, t), n in (inp.starter_lookup or {}).items() if t == team and d < gd)
                g = GMX.live_mixture(g, ctx.get(f"{side}_goalie_status") == "Confirmed", starts, gd)
        except Exception as e:
            print(f"  [WARN] goalie mixture {side}: {e}")
        out.append(g)
    return out[0], out[1]


def sim_run(game, ctx, inp, bf, n=None):
    """(SimRun, None) when the simulator can run this game at its own rates (``n`` times, default the
    server's), else (None, why).  Never raises."""
    if inp.sim is None:
        return None, "simulator not loaded"
    h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    t0 = time.time()
    try:
        rest = _sim_rest(ctx)
        hg, ag = _sim_goalies(game, ctx, inp)
        return inp.sim.run(game.get("id"), h, a, h_goalie=hg, a_goalie=ag, bf=sim_lineup(game, inp, bf),
                           h_rest=rest["home"], a_rest=rest["away"],
                           game_type=int(str(ctx.get("game_type") or "02")), n=n)
    except Exception as e:
        print(f"  [WARN] simulator {a}@{h}: {e}")
        return None, f"error: {type(e).__name__}: {e}"
    finally:
        inp.sim_stats["seconds"] += time.time() - t0


# ── edge check: a +EV tag has to survive what nobody has confirmed ────────────
# A price away from the books' is the signal to go back to the lineups.  This season, at the last
# run before 613 games (to 2026-12-28): a goalie priced without a confirmation did not start 17% of
# the time, a flagged skater priced as playing sat out 16%, and a day-to-day skater left out of
# the lines dressed 26% (41% of the good ones).

DAY_TO_DAY = ("dtd", "day-to-day", "questionable", "doubtful")
# Runs per re-simulation: one skater moves the win % by a few tenths of a point, a goalie by one or
# two, and the 20,000 runs of a published game leave 0.45 of noise in that difference (0.2 here).
CHECK_SIMS = 100_000


def edge_doubts(game, ctx, inp, side):
    """[(TRI, player, need, starters, lineups)]: the unconfirmed inputs that can go against a bet on
    ``side``, each with what to price when it does: the ``ctx`` starter that changes and the
    lineups.  ``need``, what the bet needs of the player:

      starts  a goalie of either team who is not confirmed (else the other one starts)
      plays   a projected skater of the bet's team who is a game-time decision or on the injury
              report (else he is out)
      sits    a day-to-day skater missing from the opponent's lines (else he takes the last spot
              of his position)"""
    tris = {s: game.get(f"{s}TeamAbbrev") for s in SIDES}
    out = []
    for s, tri in tris.items():
        starter = ctx.get(f"{s}_goalie_confirmed")
        if not starter or ctx.get(f"{s}_goalie_status") == "Confirmed":
            continue
        pair = [p.get("name") for p in (inp.lineups.get(tri) or {}).get("g") or []] + (inp.team_goalies.get(tri) or [])
        other = next((n for n in pair if n and norm_name(n) != norm_name(starter)), None)
        if other:
            out.append((tri, starter, "starts", {f"{s}_goalie_confirmed": other}, inp.lineups))

    def with_line(tri, key, line):
        return {**inp.lineups, tri: {**inp.lineups[tri], key: line}}

    tri = tris[side]
    listed = {norm_name(i.get("name")) for i in inp.injuries.get(tri) or []}
    for key, line in (inp.lineups.get(tri) or {}).items():
        if not isinstance(line, list) or not re.fullmatch(r"[fd]\d", str(key)):
            continue
        for p in line:
            if str(p.get("injuryStatus") or "").lower() in OUT_STATUSES:
                continue
            if p.get("gameTimeDecision") or norm_name(p.get("name")) in listed:
                out.append((tri, p.get("name"), "plays", {},
                            with_line(tri, key, [{**x, "injuryStatus": "out"} if x is p else x for x in line])))

    tri = tris["away" if side == "home" else "home"]
    lu, report = inp.lineups.get(tri) or {}, inp.injuries.get(tri) or []
    settled = {norm_name(n) for n in lineup_names(lu)} | set(reported_out(report, inp.news.get(tri), game_date_of(game)))
    for p, status in [(p, p.get("injuryStatus")) for p in lu.get("ir") or []] + [(i, i.get("status")) for i in report]:
        name = norm_name(p.get("name"))
        pos = p.get("position") or inp.positions.get((tri, name))      # neither: a goalie, or nobody we rate
        key = max((k for k in lu if re.fullmatch(r"d\d" if pos == "D" else r"f\d", str(k)) and lu[k]), default=None)
        if str(status or "").lower() not in DAY_TO_DAY or name in settled or pos in (None, "G") or not key:
            continue
        settled.add(name)
        out.append((tri, p.get("name"), "sits", {},
                    with_line(tri, key, lu[key][:-1] + [{"name": p.get("name"), "number": p.get("number")}])))
    return out


def edge_check(game, ctx, inp, priced, price, hp, ap):
    """The players tonight's +EV tag hangs on, worst first ([{tri, name, need}]), or None: no tag, or
    it survives.  Every ``edge_doubts`` input is played out against the bet on its own and the game
    simulated again; the change (in logits) is applied to the model's win % and the game priced again
    (``price``: model probability -> market.price_game).  The tag hangs on the player when the bet is
    then gone.  Only for games the simulator priced."""
    def shown(pr):
        """Side of the bet the site shows at this pricing (its rounded numbers), or None."""
        ev = [None if e is None else round(e, 4) for e in (pr["ev_home"], pr["ev_away"])]
        bet = market.suggested_bet(round(pr["blended_prob_home"], 3), *ev, hp, ap)
        return pr["bet_side"] or (bet[0] if bet else None)

    def simulated(goalies, lineups):
        """Logit P(home win) with these goalies and lineups, or None."""
        run, _ = sim_run(game, {**ctx, **goalies}, replace(inp, lineups=lineups), None, n=CHECK_SIMS)
        return _logit(run.p_home) if run is not None else None

    side = shown(priced)
    doubts = edge_doubts(game, ctx, inp, side) if side else []
    base = simulated({}, inp.lineups) if doubts else None
    held = []
    for tri, name, need, goalies, lineups in doubts:
        z = simulated(goalies, lineups)
        if base is None or z is None:
            continue
        alt = price(1 / (1 + math.exp(base - z - _logit(priced["model_prob_home"]))))
        if shown(alt) != side:
            held.append((alt[f"ev_{side}"], {"tri": tri, "name": name, "need": need}))
    held = [d for _, d in sorted(held, key=lambda x: x[0])]
    if held:
        print(f"  [edge] {game.get('awayTeamAbbrev')}@{game.get('homeTeamAbbrev')}: +EV on hold unless "
              + ", ".join(f"{d['name']} {d['need']}" for d in held))
    return held or None


def sim_outputs(game, ctx, inp, p_pub, total_pub, go, bf, run=None, why=None):
    """Simulator columns (bu.sim.live.COLUMNS) for one pregame row: all derivative markets,
    anchored to the published win % and total; Poisson fallback flagged in ``sim_status``.
    ``run`` / ``why``: the game as already simulated by ``sim_run`` (else simulated here).
    Never raises."""
    if inp.sim is None:
        return {}
    h, a = game.get("homeTeamAbbrev"), game.get("awayTeamAbbrev")
    t0 = time.time()
    try:
        if run is None and why is None:
            run, why = sim_run(game, ctx, inp, bf)
        rest = _sim_rest(ctx)
        return inp.sim.game(game.get("id"), h, a, p_pub, total_pub,
                            h_goalie=ctx.get("home_goalie_confirmed") or None,
                            a_goalie=ctx.get("away_goalie_confirmed") or None,
                            h_rest=rest["home"], a_rest=rest["away"],
                            game_type=int(str(ctx.get("game_type") or "02")), odds=go,
                            home_name=game["homeTeam"], away_name=game["awayTeam"],
                            run=run, why=why or ("not simulated" if run is None else None))
    except Exception as e:
        print(f"  [WARN] simulator {a}@{h}: {e}")
        return {}
    finally:
        inp.sim_stats["games"] += 1
        inp.sim_stats["seconds"] += time.time() - t0


def _blend_pct(p_model, q, w):
    p = market.blend(p_model, q, w) if q is not None else float(p_model)
    return round(100 * p, 1)


def shadow_outputs(game, ctx, inp, d, p_published, q, w, bu_on_features, extra_terms, published_bu=None):
    """Shadow columns (DESIGN §6.2; preregistration amendments of 2026-10-01): published-style
    blends (same market price and blend weight as ``home_win_pct``) of

      bu_shadow_home_win_pct   the joint model WITH the RAPM v2 lineup term on (tonight's
                               bu_d_net / bu_d_delta, neutral 0 when the term is unavailable);
                               = home_win_pct when that model is what was published
      f1_shadow_*              the replaced live model (F1 lineup term, xG v1 inputs;
                               models/shadow/game_model_f1.pkl), the rollback shadow and
                               Gate C's incumbent; = home_win_pct when the fallback published it

    ``published_bu``: True when ``p_published`` is the joint model's term-on blend (default:
    PONYXG_BU=on).  Empty when the live model has no BU term / no shadow model is configured.
    Never raises."""
    out = {"bu_shadow_home_win_pct": None, "f1_shadow_model_win_pct": None, "f1_shadow_home_win_pct": None}
    ml = inp.ml
    home, away = game["homeTeam"], game["awayTeam"]
    kw = dict(h_goalie=ctx["home_goalie_confirmed"] or None, a_goalie=ctx["away_goalie_confirmed"] or None,
              h_rest_days=ctx.get("_home_model_rest"), a_rest_days=ctx.get("_away_model_rest"))
    try:
        if getattr(ml, "uses_bu", False):
            if published_bu is None:
                published_bu = bu_mode() in ("on", "nofin")
            if published_bu:
                out["bu_shadow_home_win_pct"] = round(100 * p_published, 1)
            else:
                ds = ml.predict_detail(home, away, game_date_of(game), extra_terms=[],
                                       extra_features=bu_on_features or {c: 0.0 for c in BU_COLUMNS}, **kw)
                if ds is not None:
                    out["bu_shadow_home_win_pct"] = _blend_pct(ds["home_win_prob"], q, w)
    except Exception as e:
        print(f"  [WARN] BU shadow {away}@{home}: {e}")
    sh = inp.shadow
    if sh is not None and getattr(sh, "available", False):
        try:
            lf = fasttrack_lineup(game, inp, ml=sh)
            ef = {c: (lf[c] if lf else 0.0) for c in ("d_lineup", "d_lineup_level")} if sh.uses_lineups else None
            ds = sh.predict_detail(home, away, game_date_of(game), extra_features=ef, **kw)
            if ds is not None:
                out["f1_shadow_model_win_pct"] = round(100 * ds["home_win_prob"], 1)
                out["f1_shadow_home_win_pct"] = _blend_pct(ds["home_win_prob"], q, w)
                print(f"  [shadow] {away}@{home}: live {100 * d['model_prob_raw']:.1f}% model, "
                      f"F1 {100 * ds['home_win_prob']:.1f}% (d_lineup "
                      f"{(ef or {}).get('d_lineup', 0.0):+.3f})")
        except Exception as e:
            print(f"  [WARN] F1 shadow {away}@{home}: {e}")
    return out


def confidence(p, preseason, tiers):
    """(grade, note).  A: favourite >= 65%, B: 60-65%, C: below 60%; capped at
    B while either team is on preseason priors (< 10 GP).  The note quotes
    the live hit rate of that tier from model_report.json."""
    conf = max(p, 1 - p)
    grade = "A" if conf >= 0.65 else ("B" if conf >= 0.60 else "C")
    if preseason and grade == "A":
        grade = "B"
    tier = "65+" if conf >= 0.65 else ("60-65" if conf >= 0.60 else ("55-60" if conf >= 0.55 else "50-55"))
    t = next((x for x in tiers if x.get("tier") == tier and x.get("n")), None)
    note = ""
    if t and t.get("accuracy") is not None:
        note = (f"{tier}% favourites won {100 * t['accuracy']:.0f}% of {t['n']} live picks "
                f"({t.get('season', 'last season')})")
    if preseason:
        note = (note + "; " if note else "") + "early season: model on preseason priors"
    return grade, note


def pick_summary(home, away, p_home, rows):
    """<=160-char sentence naming the favourite and the top 2 factors."""
    fav, pct = (home, p_home) if p_home >= 0.5 else (away, 1 - p_home)
    top = sorted(rows, key=lambda r: abs(r["wp_delta_pts"]), reverse=True)[:2]
    parts = []
    for r in top:
        who = home if r["wp_delta_pts"] >= 0 else away
        parts.append(f"{FACTOR_SHORT.get(r['factor'], r['label'].lower())} "
                     f"({abs(r['wp_delta_pts']):.1f} pts to {who})")
    s = f"{fav} {100 * pct:.0f}%. Biggest factors: {' and '.join(parts)}."
    if len(s) > 160:
        s = s[:157].rstrip() + "..."
    return s


def incumbent_lineup_inputs(game, inp, model):
    """(extra_terms, extra_features, lineup detail) for a model WITHOUT the RAPM term: the F1
    lineup features when ``model`` uses them (its 'lineup_goalie' factor replaces the separate
    lineup_adjust term), the legacy lineup_adjust logit term otherwise."""
    if getattr(model, "uses_lineups", False):
        lf = fasttrack_lineup(game, inp, ml=model)
        return [], {c: (lf[c] if lf else 0.0) for c in ("d_lineup", "d_lineup_level")}, \
            (lf if (lf and lf.get("lineup_ok")) else None)
    l_logit, l_detail = lineup_term(game, inp)
    return [("lineup", "Lineups & injuries", l_logit)], None, l_detail


def build_model_outputs(game, ctx, inp):
    """Model outputs for a pregame game (FROZEN_COLUMNS), or None."""
    ml = inp.ml
    if ml is None or not getattr(ml, "available", False):
        return None
    home, away = game["homeTeam"], game["awayTeam"]
    gd = game_date_of(game)
    bu_on_features = None    # term-on model features, for the BU shadow when it is not published
    published_bu = None      # True: the joint model with the term on is what gets published
    model = ml
    bf = None
    if getattr(ml, "uses_bu", False):
        # RAPM v2 lineup term (bu.lineup.serve.LiveLineupTerm): tonight's DFO lines minus
        # players out; neutral 0 when the bundle is stale or a side fails the coverage gate.
        bf = bu_lineup(game, inp)
        on = bu_mode() in ("on", "nofin")
        term_ok = bool(bf and bf.get("bu_ok"))
        fin_missing = bool(bf and bf.get("fin_missing"))
        bu_on_features = {c: (float(bf.get(c) or 0.0) if term_ok else 0.0) for c in BU_COLUMNS}
        sh = inp.shadow
        nofin = nofin_model(inp) if (on and term_ok and fin_missing) else None
        if on and term_ok and not fin_missing:
            published_bu = True
            extra, extra_features, l_detail = [], bu_on_features, bu_detail(bf)
        elif nofin is not None:
            # The bundle has no FIN table (older refresh code, no fin pack for the season): serve
            # the joint model trained WITHOUT bu_d_fin (shadow.rapm), never a zero-filled FIN.
            published_bu = True
            model = nofin
            print(f"  [bu] {away}@{home}: no FIN in the serving bundle; publishing {nofin.model_version}")
            extra, extra_features, l_detail = [], bu_on_features, bu_detail(bf)
        elif sh is not None and getattr(sh, "available", False):
            # Term switched off (PONYXG_BU=off|shadow) or unavailable for this game (stale
            # bundle, unmapped / under-covered lineup): publish the incumbent WITHOUT the term,
            # i.e. the F1 rollback model (DESIGN §5.2).  Zero-filling bu_d_net / bu_d_delta in
            # the joint model is not neutral: bu_d_net carries part of team strength there, so
            # zeros shrink every pick toward 50% (walk-forward 2023-26: +0.0013 / +0.0007 /
            # +0.0005 log loss per game vs the F1 model, logit SD -20%).
            published_bu = False
            model = sh
            why = f"PONYXG_BU={bu_mode()}" if not on else (
                (bf or {}).get("reason") or ("no FIN in the bundle" if fin_missing else "term unavailable"))
            print(f"  [bu] {away}@{home}: publishing the F1 rollback model {sh.model_version} ({why})")
            extra, extra_features, l_detail = incumbent_lineup_inputs(game, inp, sh)
        else:
            # no rollback model on disk: the joint model with a neutral term (logged)
            published_bu = False
            extra, extra_features, l_detail = [], {c: 0.0 for c in BU_COLUMNS}, None
    else:
        extra, extra_features, l_detail = incumbent_lineup_inputs(game, inp, ml)
    d = model.predict_detail(home, away, gd, h_goalie=ctx["home_goalie_confirmed"] or None,
                          a_goalie=ctx["away_goalie_confirmed"] or None,
                          h_rest_days=ctx.get("_home_model_rest"), a_rest_days=ctx.get("_away_model_rest"),
                          extra_terms=extra, extra_features=extra_features)
    if d is None:
        return None
    p_logit = float(d["home_win_prob"])
    total_logit = float(d["expected_total"])
    # Win-% engine: the simulator's own win % (its rates from tonight's lineup, goalies, special
    # teams, home ice, rest) when it can run this game, else the logit game model (flagged).
    srun, why_sim = sim_run(game, ctx, inp, bf) if inp.sim is not None else (None, "simulator not loaded")
    engine = winpct_mode(inp.sim)
    terms = None
    if engine == "sim" and srun is not None:
        try:
            p_model = min(max(srun.p_home, PROB_FLOOR), PROB_CEIL)
            t0 = time.time()
            terms = inp.sim.breakdown(srun, p_model)
            inp.sim_stats["seconds"] += time.time() - t0
            total = srun.total if sim_total_mode(inp.sim) == "sim" else total_logit
            model_version = inp.sim.version
        except Exception as e:      # never break the run: the logit publishes this game
            print(f"  [WARN] simulator win % {away}@{home}: {e}")
            why_sim, terms = f"breakdown failed: {e}", None
    if terms is None:
        if engine == "sim":
            print(f"  [winpct] {away}@{home}: logit published ({why_sim})")
        engine = "logit"
        p_model = p_logit
        terms = [(t["factor"], t["label"], float(t["logit"])) for t in d["logit_terms"]]
        total = total_logit
        model_version = d.get("model_version") or getattr(model, "model_version", "")
    go = inp.odds.get(str(game.get("id"))) or {}
    hp = price_of(go.get("home_ml", go.get(home)))
    ap = price_of(go.get("away_ml", go.get(away)))

    def price(p):
        return market.price_game(p, hp, ap, ctx["home_gp"], ctx["away_gp"], state=inp.gate_state,
                                 market_source=go.get("source"), fetched_at=go.get("fetched_at"))

    priced = price(p_model)
    held = edge_check(game, ctx, inp, priced, price, hp, ap) if engine == "sim" else None
    if held and priced["bet_side"]:      # an official bet waits for the same answer
        priced.update(ev_gated=False, bet_side=None, units=None,
                      gate_reasons=[f"On hold: needs {held[0]['name']} to be settled."])
    q = priced["market_prob_home"]
    w = priced["blend_weight"]
    rows, p_final = goal_model.wp_breakdown(terms, total,
                                            market_logit=_logit(q) if q is not None else None,
                                            blend_weight=w if q is not None else None)
    p = float(priced["blended_prob_home"])
    if abs(p_final - p) > 0.002:     # only the model's 3-97% numerical guard can cause this
        print(f"  [WARN] breakdown {p_final:.4f} vs published {p:.4f} for {away}@{home}")
    win_pct = round(100 * p, 1)
    wp = round_to_sum([r["wp_delta_pts"] for r in rows], win_pct - 50, 2)
    hx, ax = goal_model.display_xg(p, total)
    hx, ax = round(hx, 2), round(ax, 2)
    bx, bax = goal_model.display_xg(0.5, total)
    hparts = round_to_sum([bx] + [r["xg_home_delta"] for r in rows], hx, 2)
    aparts = round_to_sum([bax] + [r["xg_away_delta"] for r in rows], ax, 2)
    breakdown = [{"factor": r["factor"], "label": r["label"], "wp_delta_pts": v,
                  "xg_home_delta": round(r["xg_home_delta"], 3), "xg_away_delta": round(r["xg_away_delta"], 3)}
                 for r, v in zip(rows, wp)]

    def explained(parts):
        out = [f"Even matchup: {parts[0]:.2f}"]
        out += [f"{r['label']}: {v:+.2f}" for r, v in zip(rows, parts[1:])]
        return out

    preseason = bool(d.get("preseason_prior"))
    grade, note = confidence(p, preseason, inp.tiers)
    ev_h, ev_a = priced["ev_home"], priced["ev_away"]
    units, side = priced["units"], priced["bet_side"]
    wager = f"{side.title()} {units} {'Unit' if units == 1.0 else 'Units'}" if (units and side) else "No Bet"
    out = {
        "model_version": model_version,
        "preseason_prior": preseason,
        "home_model_win_pct": round(100 * p_model, 1), "away_model_win_pct": round(100 * (1 - p_model), 1),
        "home_win_pct": win_pct, "away_win_pct": round(100 - win_pct, 1),
        # Fair lines: *_model_odds of the model-only %, *_blend_odds of the published (blended) %.
        # Computed from the rounded percentages so the CSV is self-consistent.
        "home_model_odds": prob_to_odds(round(100 * p_model, 1) / 100),
        "away_model_odds": prob_to_odds(round(100 * (1 - p_model), 1) / 100),
        "home_blend_odds": prob_to_odds(win_pct / 100),
        "away_blend_odds": prob_to_odds(round(100 - win_pct, 1) / 100),
        "home_vegas_odds": int(hp) if hp is not None else None,
        "away_vegas_odds": int(ap) if ap is not None else None,
        "home_vegas_win_pct": round(100 * q, 1) if q is not None else None,
        "away_vegas_win_pct": round(100 - round(100 * q, 1), 1) if q is not None else None,
        "blend_weight": round(w, 3) if q is not None else None,
        "home_ev": round(ev_h, 4) if ev_h is not None else None,
        "away_ev": round(ev_a, 4) if ev_a is not None else None,
        "ev_gated": bool(priced["ev_gated"]),
        "bet_side": side if units else None,
        "units": units if units else None,
        "wager_recommendation": wager,
        "gate_reason": (priced.get("gate_reasons") or [""])[0],
        "edge_check": held,
        "market_source": priced.get("market_source") if q is not None else None,
        "market_fetched_at": priced.get("market_fetched_at") if q is not None else None,
        "home_xg": hx, "away_xg": ax, "expected_total": round(total, 2),
        "home_xg_explained": explained(hparts), "away_xg_explained": explained(aparts),
        "home_wp_breakdown": breakdown,
        "pick_summary": pick_summary(home, away, p, breakdown),
        "confidence_grade": grade, "confidence_note": note,
        "home_model_goalie": ctx["home_goalie_confirmed"], "away_model_goalie": ctx["away_goalie_confirmed"],
        "home_lineup_score": round(l_detail["home"]["dq"], 4) if l_detail else None,
        "away_lineup_score": round(l_detail["away"]["dq"], 4) if l_detail else None,
        "home_lineup_matched": l_detail["home"]["matched"] if l_detail else None,
        "away_lineup_matched": l_detail["away"]["matched"] if l_detail else None,
    }
    # The logit game model, logged every run (rollback shadow): model-only, blended %, total
    p_logit_pub = market.blend(p_logit, q, w) if q is not None else p_logit
    out.update({"winpct_engine": engine, "logit_model_win_pct": round(100 * p_logit, 1),
                "logit_home_win_pct": round(100 * p_logit_pub, 1), "logit_expected_total": round(total_logit, 2)})
    # The BU / F1 shadows keep their meaning (blends of the logit models): for them 'published'
    # is the logit's own blend.
    out.update(shadow_outputs(game, ctx, inp, d, p_logit_pub, q, w, bu_on_features, extra,
                              published_bu=published_bu))
    for k in ("total_line", "total_over", "total_under", "three_way_tie"):
        out[k] = go.get(k)
    for side_, team in (("home", home), ("away", away)):
        for k in ("puckline", "puckline_spread", "1p_ml", "three_way"):
            out[f"{side_}_{k}"] = go.get(f"{team}_{k}")
    out.update(sim_outputs(game, ctx, inp, p, total, go, bf, run=srun, why=why_sim))
    return out


# ── rows ─────────────────────────────────────────────────────────────────────

def build_row(game, inp):
    existing_row = find_existing(game, inp.existing)
    status = game_status(game, existing_row, inp.now)
    ctx = build_context(game, inp, existing_row)
    row = {c: None for c in COLUMNS}
    row.update({k: v for k, v in ctx.items() if not k.startswith("_")})
    if status == "freeze":
        for c in FROZEN_COLUMNS:
            row[c] = existing_row.get(c, "")
        relabel_fair_odds(row)
        row["prediction_status"] = STATUS_FROZEN
    elif status == "no_pregame":
        row["prediction_status"] = STATUS_NO_PREGAME
    else:
        out = build_model_outputs(game, ctx, inp)
        if out is None:
            row["prediction_status"] = STATUS_NO_MODEL
        else:
            row.update(out)
            row["prediction_status"] = STATUS_PREGAME
            row["predicted_at"] = SC.iso_z(inp.now)
            # Keep the earlier timestamp when nothing the model produced
            # changed, so an unchanged hourly run rewrites nothing.
            if existing_row and existing_row.get("prediction_status") == STATUS_PREGAME and \
                    all(fmt(row[c]) == (existing_row.get(c) or "") for c in FROZEN_COLUMNS if c != "predicted_at"):
                row["predicted_at"] = existing_row.get("predicted_at") or row["predicted_at"]
    return {c: fmt(row.get(c)) for c in COLUMNS}


def build_rows(inp):
    inp._gsax_pct = goalie_percentiles(inp.goalie_ratings or {})
    rows = []
    for game in sorted(inp.schedule, key=lambda g: (g.get("startTimeUTC") or "", g.get("id") or 0)):
        if not game.get("homeTeam") or not game.get("awayTeam"):
            continue
        rows.append(build_row(game, inp))
    return rows


# ── I/O ──────────────────────────────────────────────────────────────────────

def _read_json(path, default=None):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _load_tiers():
    rep = _read_json(os.path.join(PUBLIC_DATA, "model_report.json"), {}) or {}
    seasons = rep.get("seasons") or {}
    for label in sorted(seasons, reverse=True):
        tiers = ((seasons[label] or {}).get("all") or {}).get("tiers") or []
        if sum(t.get("n") or 0 for t in tiers) >= 100:
            return [dict(t, season=label) for t in tiers]
    return []


def _starter_lookup(gs):
    out = {}
    if gs is None or gs.empty or "starting_goalie" not in gs.columns:
        return out
    for d, team, g in zip(gs["game_date"].astype(str), gs["team"], gs["starting_goalie"]):
        if isinstance(g, str) and g:
            out[(d[:10], team)] = g
    return out


def load_inputs(now=None, schedule=None):
    """Everything build_rows needs, from disk and the network."""
    now = now or datetime.now(timezone.utc)
    teams = pd.read_csv(os.path.join(SCRIPT_DIR, "nhl_teams.csv"))
    all_tris = sorted(teams["Team Tricode"])
    full_names = dict(zip(teams["Team Tricode"], teams["Team Name"]))

    if schedule is None:
        schedule = _read_json(os.path.join(SCRIPT_DIR, "upcoming_games.json"), []) or []
    inp = Inputs(now=now, schedule=schedule, full_names=full_names)

    tris = sorted({g.get(k) for g in schedule for k in ("homeTeamAbbrev", "awayTeamAbbrev") if g.get(k)})
    print(f"Club schedules for {len(tris)} teams...")
    inp.club_games = {t: SC.load_club_schedule(t, now=now) for t in tris}
    inp.standings_gp = SC.fetch_standings_gp(now)
    if len(inp.standings_gp) < 32:
        print(f"  [WARN] standings returned {len(inp.standings_gp)} teams; GP from club schedules")
    inp.st_table = SC.special_teams_table(SC.special_teams_totals(), inp.standings_gp, all_tris)
    inp.st_prev = SC.rank_season_table(SC.special_teams_totals(PREV_START_YEAR))
    try:
        inp.hist_gamestats = pd.read_csv(os.path.join(SCRIPT_DIR, "nhl_historical_gamestats.csv"),
                                         usecols=["game_id", "team", "opponent", "result"])
    except Exception as e:
        print(f"  [WARN] historical gamestats unavailable ({e}); no previous-season H2H")

    from fetch_nhl_goalie_stats import load_goalie_season_lines
    inp.goalie_lines = load_goalie_season_lines()
    po = _read_json(os.path.join(PUBLIC_DATA, "goalie_playoff_career_stats.json"), {}) or {}
    inp.goalie_po = {n: v.get("display", "") for n, v in po.items() if isinstance(v, dict)}
    inp.goalie_ratings = _read_json(os.path.join(PUBLIC_DATA, "goalie_ratings.json"), {}) or {}
    inp.odds = _read_json(os.path.join(SCRIPT_DIR, "odds.json"), {}) or {}
    inp.dfo_goalies = _read_json(os.path.join(SCRIPT_DIR, "dailyfaceoff_goalies.json"), {}) or {}
    inp.team_goalies = _read_json(os.path.join(PUBLIC_DATA, "team_goalies.json"), {}) or {}
    rated = _read_json(os.path.join(PUBLIC_DATA, "player_ratings.json"), {}) or {}
    for r in rated.get("rows") or []:
        r = dict(zip(rated["columns"], r))
        inp.positions[(r["team"], norm_name(r["name"]))] = r["pos"]
    inj = _read_json(os.path.join(PUBLIC_DATA, "injuries.json"), []) or []
    if isinstance(inj, dict):
        inj = inj.get("players") or [p for v in inj.values() if isinstance(v, list) for p in v]
    for p in inj:
        if isinstance(p, dict) and p.get("team"):
            inp.injuries.setdefault(p["team"], []).append(p)

    import fetch_dailyfaceoff
    print("Fetching lineups...")
    try:
        lst = [{"triCode": t, "teamName": full_names.get(t, t)} for t in all_tris]
        inp.lineups = fetch_dailyfaceoff.fetch_lineups(lst) or {}
    except Exception as e:
        print(f"  [WARN] lineups unavailable: {e}")
        inp.lineups = _read_json(os.path.join(SCRIPT_DIR, "team_lineups.json"), {}) or {}
    try:
        inp.news = fetch_dailyfaceoff.fetch_player_news() or {}
    except Exception as e:
        print(f"  [WARN] player news unavailable: {e}")
        inp.news = _read_json(os.path.join(SCRIPT_DIR, "player_news.json"), {}) or {}

    game_dates = {}
    for g in sorted(schedule, key=game_date_of):
        for k in ("homeTeamAbbrev", "awayTeamAbbrev"):
            game_dates.setdefault(g.get(k), game_date_of(g))
    for tri, names in sorted(mark_unavailable(inp.lineups, inp.injuries, inp.news, game_dates).items()):
        print(f"  [lineup] {tri}: out of the projected lineup: " + ", ".join(f"{n} ({why})" for n, why in names))

    gs = read_season_csv("gamestats")
    inp.starter_lookup = _starter_lookup(gs)
    inp.existing = load_existing_predictions()
    inp.gate_state = market.load_gate_state()
    inp.tiers = _load_tiers()

    try:
        # Gap-driven top-up of this season's boxscore lineups (fast track F1 state).
        import lineup_adjust
        lineup_adjust.update_current_store()
    except Exception as e:
        print(f"  [WARN] lineup store top-up failed: {e}")
    try:
        from ml_predict import MLPredictor
        inp.ml = MLPredictor(gs, goalie_ratings=inp.goalie_ratings)
    except Exception as e:
        print(f"[WARN] ML predictor unavailable: {e}")
        inp.ml = None
    if bu_mode() == "nofin" and getattr(inp.ml, "uses_fin", False):
        # rollback switch: the joint model without FIN is the live model (its F1 chain below)
        alt = load_shadow(inp.ml, gs, inp.goalie_ratings, key="rapm")
        if alt is not None:
            print(f"[ML] PONYXG_BU=nofin: serving {alt.model_version} instead of {inp.ml.model_version}")
            inp.ml = alt
        else:
            print("[WARN] PONYXG_BU=nofin but no shadow.rapm model; serving the live model")
    inp.shadow = load_shadow(inp.ml, gs, inp.goalie_ratings)
    try:
        from bu.sim.live import SimServer
        inp.sim = SimServer.load(SEASON_ID)
        if not inp.sim.available:
            print(f"[WARN] game simulator unavailable ({inp.sim.error}); markets from the Poisson fallback")
    except Exception as e:
        print(f"[WARN] game simulator unavailable: {e}")
        inp.sim = None
    try:
        from lineup_adjust import LineupAdjuster
        inp.lineup_adj = LineupAdjuster.from_files()
    except Exception as e:
        print(f"[WARN] lineup adjuster unavailable: {e}")
        inp.lineup_adj = None

    import fetch_goalie_history
    memo = {}

    def vs_opp(name, tri, opp):
        k = (name, opp)
        if k not in memo:
            try:
                memo[k] = fetch_goalie_history.fetch_goalie_vs_opponent(name, tri, opp)
            except Exception as e:
                print(f"  [WARN] vs-opponent {name} vs {opp}: {e}")
                memo[k] = None
        return memo[k]
    inp.vs_opp = vs_opp
    inp._save_vs_cache = fetch_goalie_history.save_cache
    return inp


def write_rows(rows, paths=PRED_PATHS):
    for p in paths:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        tmp = p + ".tmp"
        with open(tmp, "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=COLUMNS)
            w.writeheader()
            for r in rows:
                w.writerow(r)
        os.replace(tmp, p)
        print(f"Saved {len(rows)} predictions to {os.path.relpath(p, REPO_ROOT)}")


def write_last_updated(now, paths=LAST_UPDATED_PATHS):
    stamp = SC.iso_z(now)
    for p in paths:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w") as f:
            json.dump({"last_refresh": stamp}, f)
    return stamp


def _print_rows(rows):
    print(f"\n{'Date':<11} {'Away':<14} {'Home':<14} {'Status':<22} {'H win%':>7} {'Mkt%':>6} {'H EV':>7} {'Wager'}")
    for r in rows:
        print(f"{r['game_date']:<11} {r['away_team']:<14} {r['home_team']:<14} {r['prediction_status']:<22} "
              f"{r['home_win_pct']:>7} {r['home_vegas_win_pct']:>6} {r['home_ev']:>7} {r['wager_recommendation']}")


def predict(now=None):
    now = now or datetime.now(timezone.utc)
    print(f"Predicting for NHL date {today_local(now)} ({SEASON_ID})...")
    inp = load_inputs(now)
    from http_utils import request_count
    before = request_count("/game-log/")
    rows = build_rows(inp)
    st = inp.sim_stats
    if st["games"]:
        print(f"[sim] {st['games']} game(s) simulated in {st['seconds']:.1f} s "
              f"({st['seconds'] / st['games']:.2f} s per game incl. anchoring and pricing)")
    goalies = {r[f"{s}_goalie_confirmed"] for r in rows for s in SIDES if r[f"{s}_goalie_confirmed"]}
    print(f"Goalie vs-opponent lines: {len(goalies)} goalies, {request_count('/game-log/') - before} "
          "game-log API calls (<= 2 per goalie on a warm cache)")
    try:
        inp._save_vs_cache()
    except Exception as e:
        print(f"  [WARN] could not save goalie vs-opponent cache: {e}")
    _print_rows(rows)
    write_rows(rows)
    stamp = write_last_updated(now)
    print(f"Done. {len(rows)} games, refresh stamp {stamp}")
    pregame = [r for r in rows if r["prediction_status"] == STATUS_PREGAME]
    fallback = [r for r in pregame if r.get("winpct_engine") == "logit"] if winpct_mode(inp.sim) == "sim" else []
    return {"status": "ok", "rows_written": len(rows), "pregame": len(pregame), "fallback": len(fallback)}


if __name__ == "__main__":
    predict()
