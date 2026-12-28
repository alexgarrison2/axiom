"""The edge check (predict_games.edge_check, contract v2.6): a +EV tag is priced again with every
unconfirmed goalie and day-to-day skater going against it, and is put on hold when it dies."""
import csv
import datetime as dt
import json
import math
from types import SimpleNamespace

import pandas as pd
import pytest

import grade_bets as G
import market
import predict_games as P
import snapshot_predictions as SP
from bu.sim import engine as EN
from bu.sim import rates as RT
from bu.sim.live import SimRun
from test_season_context import OPENER, StubML, entry, game, inputs
from test_winpct_engine import StubSim, _row, _validate

NOW = dt.datetime(2026, 12, 28, 18, 0, tzinfo=dt.timezone.utc)
GM = game(2026020600, "2026-12-28", "23:00", 2, "FUT", "PIT", "EDM")
# What each name is worth to his team's win chance (logits); everybody else is worth nothing.
WORTH = {"Home Starter": 0.30, "Away Starter": 0.30, "Home Star": 0.25, "Away Star": 0.25, "Home Injured": 0.40}


class Sim:
    """P(home win) from who dresses and who starts; remembers how often it was asked."""

    def __init__(self):
        self.runs = []

    def run(self, game_id, h, a, *, h_goalie, a_goalie, bf, n=None, **kw):
        z = sum(WORTH.get(x, 0) for x in [h_goalie, *bf["home"]]) - sum(WORTH.get(x, 0) for x in [a_goalie, *bf["away"]])
        self.runs.append(n)
        return SimpleNamespace(p_home=1 / (1 + math.exp(-z))), None


class Term:
    """The lineup term, reduced to the names it was asked to price."""
    intercept = 2.5

    def features(self, h, a, lu_h, lu_a):
        def dressed(lu):
            return [p["name"] for k, line in lu.items() if k[0] in "fd" for p in line if p.get("injuryStatus") != "out"]
        return {"bu_ok": True, "home": dressed(lu_h), "away": dressed(lu_a)}


def man(name, **kw):
    return {"name": name, "number": 9, "injuryStatus": None, "gameTimeDecision": False, **kw}


def lines(side, **kw):
    return {"f1": [man(f"{side} Star")], "f4": [man(f"{side} Fourth"), man(f"{side} Spare")], "d3": [man(f"{side} Pair")],
            "g": [man(f"{side} Starter"), man(f"{side} Backup")], "ir": [], **kw}


def check(ctx=None, home=None, away=None, injuries=None, news=None, p_model=0.58, odds=(100, -120)):
    """(edge_check result, simulator) for PIT (home) vs EDM with the home side tagged at +100."""
    sim = Sim()
    inp = P.Inputs(now=NOW, schedule=[], sim=sim, ml=SimpleNamespace(bu_term=Term(), meta={}),
                   lineups={"PIT": home or lines("Home"), "EDM": away or lines("Away")},
                   injuries=injuries or {}, news=news or {}, positions={("PIT", P.norm_name("Home Injured")): "C"}, gate_state={})
    ctx = {"home_goalie_confirmed": "Home Starter", "away_goalie_confirmed": "Away Starter",
           "home_goalie_status": "Confirmed", "away_goalie_status": "Confirmed", "game_type": "02", **(ctx or {})}

    def price(p):
        return market.price_game(p, *odds, 40, 40, state=inp.gate_state)
    return P.edge_check(entry(GM), ctx, inp, price(p_model), price, *odds), sim


def test_no_tag_or_nothing_in_doubt_asks_the_simulator_nothing():
    held, sim = check(p_model=0.50, ctx={"home_goalie_status": "Unconfirmed"})
    assert held is None and sim.runs == []                       # no +EV side
    held, sim = check()
    assert held is None and sim.runs == []                       # tag, everybody confirmed


def test_unconfirmed_goalie_holds_a_tag_that_needs_him():
    held, sim = check(ctx={"home_goalie_status": "Unconfirmed"})
    assert held == [{"tri": "PIT", "name": "Home Starter", "need": "starts"}]
    assert sim.runs == [P.CHECK_SIMS] * 2                         # as priced, then with the backup
    # the same goalie on a bigger edge: the tag survives the backup
    assert check(ctx={"home_goalie_status": "Unconfirmed"}, p_model=0.72)[0] is None
    # their starter in doubt can only help us
    assert check(ctx={"away_goalie_status": "Likely"})[0] is None


def test_backup_priced_as_the_starter_is_a_doubt_on_their_side():
    held, _ = check(ctx={"away_goalie_confirmed": "Away Backup", "away_goalie_status": "Unconfirmed"})
    assert held == [{"tri": "EDM", "name": "Away Backup", "need": "starts"}]


@pytest.mark.parametrize("flag", ["game-time decision", "injury report"])
def test_doubtful_skater_we_price_as_playing(flag):
    gtd = flag == "game-time decision"
    home = lines("Home", f1=[man("Home Star", gameTimeDecision=gtd)])
    injuries = {} if gtd else {"PIT": [{"name": "Home Star", "status": "Day-To-Day"}]}
    held, _ = check(home=home, injuries=injuries)
    assert held == [{"tri": "PIT", "name": "Home Star", "need": "plays"}]
    # already priced as out: settled
    out = lines("Home", f1=[man("Home Star", gameTimeDecision=gtd, injuryStatus="out")])
    assert check(home=out, injuries=injuries)[0] is None
    # their star in doubt is no threat to the bet
    assert check(away=lines("Away", f1=[man("Away Star", gameTimeDecision=True)]))[0] is None


def away_bet(**kw):
    """The other side of the same game: the visitors tagged at +100."""
    return check(p_model=0.42, odds=(-120, 100), **kw)


def test_opponent_who_may_return():
    ir = lines("Home", ir=[man("Home Injured", injuryStatus="dtd")])
    assert away_bet(home=ir)[0] == [{"tri": "PIT", "name": "Home Injured", "need": "sits"}]
    # ESPN alone lists him; his position comes with the report
    espn = {"PIT": [{"name": "Home Injured", "status": "Day-To-Day", "position": "D"}]}
    assert away_bet(injuries=espn)[0] == [{"tri": "PIT", "name": "Home Injured", "need": "sits"}]
    # settled: ESPN has him out, or the news rules him out of tonight's game
    assert away_bet(home=ir, injuries={"PIT": [{"name": "Home Injured", "status": "Out"}]})[0] is None
    said = {"PIT": [{"player": "Home Injured", "news": "Injured will not play Monday.", "date": "2026-12-28"}]}
    assert away_bet(home=ir, news=said)[0] is None
    # a goalie, somebody we do not rate, or a long-term absence is no lineup change
    assert away_bet(home=lines("Home", ir=[man("Unknown Kid", injuryStatus="dtd")]))[0] is None
    assert away_bet(home=lines("Home", ir=[man("Home Injured", injuryStatus="ir")]))[0] is None
    assert away_bet(injuries={"PIT": [{"name": "Home Injured", "status": "Day-To-Day", "position": "G"}]})[0] is None
    # our own man coming back only helps
    assert check(home=ir)[0] is None


def test_every_doubt_is_listed_worst_first():
    home = lines("Home", f1=[man("Home Star", gameTimeDecision=True)])
    held, _ = check(home=home, ctx={"home_goalie_status": "Unconfirmed"})
    assert [d["name"] for d in held] == ["Home Starter", "Home Star"]


class GoalieSim(StubSim):
    """The simulator on a synthetic game whose home backup lets in 40% more than the starter."""

    def run(self, game_id, home_tri, away_tri, *, h_goalie=None, n=None, **kw):
        row = {**_row(), "h_g_gsv": 1.4 if h_goalie == "Backup" else 1.0}
        R = RT.build_rates(pd.DataFrame([row]), self.params)
        seed = EN.game_seed(20261002, int(game_id))
        return SimRun(game_id, row, R, EN.simulate_game(R, 0, self.S, n or self.n, seed), seed), None


@pytest.mark.parametrize("gate_open", [False, True])
def test_published_row(tmp_path, monkeypatch, gate_open):
    """End to end: the held tag is in the row, and with the gate open its stake is pulled as well."""
    monkeypatch.delenv("PONYXG_WINPCT", raising=False)
    monkeypatch.setattr(P, "CHECK_SIMS", 8000)
    if gate_open:
        monkeypatch.setattr(market, "gate", lambda ev, *a, **k: (market.passes_ev(ev), []))
    gm = OPENER[3]
    odds = {str(gm["id"]): {"home_ml": 100, "away_ml": -120, "source": "bovada", "fetched_at": "2026-09-29T11:00:00Z"}}

    def row(status):
        inp = inputs(dt.datetime(2026, 9, 29, 12, tzinfo=dt.timezone.utc),
                     [entry(gm, hg="Starter", hs=status, ag="Other", as_="Confirmed")], OPENER, odds=odds, ml=StubML(),
                     sim=GoalieSim(), team_goalies={gm["home"]: ["Starter", "Backup"]})
        return P.build_rows(inp)[0]
    sure, held = row("Confirmed"), row("Unconfirmed")
    assert sure["edge_check"] == "" and float(sure["home_ev"]) >= 0.03
    assert json.loads(held["edge_check"]) == [{"tri": gm["home"], "name": "Starter", "need": "starts"}]
    assert held["home_win_pct"] == sure["home_win_pct"] and held["home_ev"] == sure["home_ev"]      # only the tag waits
    assert (sure["ev_gated"], bool(sure["units"])) == (str(gate_open), gate_open)
    assert (held["ev_gated"], held["units"], held["bet_side"], held["wager_recommendation"]) == ("False", "", "", "No Bet")
    assert _validate(tmp_path, held) == []


def test_snapshot_and_ledger_keep_a_held_tag_out_of_the_bets(tmp_path):
    held = [{"tri": "PIT", "name": "Home Starter", "need": "starts"}]
    pred = tmp_path / "p.csv"
    with open(pred, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["nhl_game_id", "game_id", "game_date", "start_time_utc", "prediction_status",
                                          "home_team", "away_team", "home_win_pct", "edge_check"])
        w.writeheader()
        w.writerow({"nhl_game_id": "2026020600", "game_id": "2026-12-28-A-B", "game_date": "2026-12-28",
                    "start_time_utc": "2026-12-28T23:00:00Z", "prediction_status": "pregame", "home_team": "B",
                    "away_team": "A", "home_win_pct": "55.0", "edge_check": json.dumps(held)})
    SP.snapshot(str(pred), str(tmp_path / "hist"), now_utc=NOW)
    row = next(csv.DictReader(open(tmp_path / "hist" / "2026-12-28.csv")))
    assert json.loads(row["edge_check"]) == held

    snap = {"home_odds": -155.0, "away_odds": 130.0, "p_home": 0.55, "home_ev_pct": -9.5, "away_ev_pct": 3.5}
    assert G.unofficial_bet(snap) == G.unofficial_bet({**snap, "edge_check": float("nan")}) == ("away", 0.7)   # older snapshots
    assert G.unofficial_bet({**snap, "edge_check": row["edge_check"]}) is None
