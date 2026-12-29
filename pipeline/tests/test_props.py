"""Player props: Bovada parsing, probability helpers, book de-vig and the board."""
import json

import numpy as np
import pandas as pd
import pytest

import fetch_props
import prop_board
import prop_model as pm


def _price(american, handicap=None):
    p = {"american": american}
    if handicap is not None:
        p["handicap"] = handicap
    return p


EVENT = {"displayGroups": [
    {"description": "Shots on Goal", "markets": [
        {"description": "Total Shots on Goal", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Over", "price": _price("-110", "53.5")}]},
        {"description": "Total Shots On Goal - Jackson Blake (CAR)", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Over", "price": _price("-180", "1.5")},
                      {"description": "Under", "price": _price("+150", "1.5")}]},
        {"description": "Total Shots On Goal - Nikolaj Ehlers (CAL)", "period": {"abbreviation": "1P"},
         "outcomes": [{"description": "Over", "price": _price("+200", "0.5")}]},
    ]},
    {"description": "Goalscorers", "markets": [
        {"description": "Anytime Goalscorer", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Jackson Blake (CAR)", "price": _price("+300")},
                      {"description": "Sebastian Aho (CAR)", "price": _price("EVEN")}]},
        {"description": "Player To Score 1st Goal", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Jackson Blake (CAR)", "price": _price("+1400")}]},
    ]},
    {"description": "Points/Assists", "markets": [
        {"description": "Player To Record 1 Or More Points", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Sebastian Aho (CAR)", "price": _price("-160")}]},
        {"description": "Assists Milestones - Sebastian Aho (CAR)", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "To Record 1+ Assists", "price": _price("+120")},
                      {"description": "To Record 2+ Assists", "price": _price("+900")}]},
        {"description": "Points Milestones - Jackson Blake (CAR)", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "To Score 1+ Points", "price": _price("+150")},
                      {"description": "To Score 2+ Points", "price": _price("+750")},
                      {"description": "To Score 3+ Points", "price": _price("+3000")}]},
        {"description": "Player To Record 1 Or More Powerplay Points", "period": {"abbreviation": "G"},
         "outcomes": [{"description": "Sebastian Aho (CAR)", "price": _price("+225")}]},
    ]},
]}


def test_parse_event_reads_player_markets_and_skips_period_and_team_markets():
    players = fetch_props.parse_event(EVENT)
    assert set(players) == {"Jackson Blake", "Sebastian Aho"}
    blake, aho = players["Jackson Blake"], players["Sebastian Aho"]
    assert blake["sog"] == [{"line": 1.5, "over": -180, "under": 150}]
    assert blake["atg"] == 300 and "first" not in blake
    assert (blake["p1"], blake["p2"]) == (150, 750) and "p3" not in blake
    assert aho == {"tag": "CAR", "atg": 100, "p1": -160, "a1": 120, "a2": 900, "ppp1": 225}


def test_poisson_and_negative_binomial_tails():
    assert pm.p_at_least_poisson([1.0], 1)[0] == pytest.approx(1 - np.exp(-1))
    assert pm.p_at_least_poisson([2.0], 2)[0] == pytest.approx(1 - 3 * np.exp(-2))
    # A huge size collapses the negative binomial to the Poisson.
    assert pm.p_at_least_nb([2.4], 3, size=1e7)[0] == pytest.approx(pm.p_at_least_poisson([2.4], 3)[0], abs=1e-5)
    # Overdispersion fattens both tails: a high line is likelier than under the Poisson.
    assert pm.p_at_least_nb([2.4], 5, size=5)[0] > pm.p_at_least_poisson([2.4], 5)[0]


def test_american_round_trip():
    assert pm.american_to_prob(-150) == pytest.approx(0.6)
    assert pm.american_to_prob(150) == pytest.approx(0.4)
    assert pm.prob_to_american(0.6) == -150 and pm.prob_to_american(0.4) == 150


def test_book_devigs_two_way_and_keeps_one_way_raw():
    b = prop_board._book({"sog": [{"line": 2.5, "over": -110, "under": -110}], "atg": 300})
    assert b["sog25"]["imp"] == pytest.approx(0.5) and b["sog25"]["devig"] is True
    assert b["atg"] == {"over": 300, "imp": 0.25, "devig": False}


@pytest.mark.parametrize("raw,expected", [
    ("Charles-Alexis Legault", "charles alexis legault"),
    ("J.J. Moser", "jj moser"),
    ("Tim Stützle", "tim stutzle"),
])
def test_name_normalization(raw, expected):
    assert prop_board.norm(raw) == expected


def test_pregame_features_use_previous_games_only():
    rows = []
    for i in range(12):
        for pid, team, opp in ((1, "AAA", "BBB"), (2, "BBB", "AAA")):
            rows.append({"game_id": 2025020000 + i, "date": f"2025-10-{i + 1:02d}", "player_id": pid,
                         "team": team, "opp": opp, "pos": "C", "toi": 18.0,
                         "goals": 0, "assists": 0, "points": 0, "shots": 3 if pid == 1 else 1, "pp_points": 0})
    logs = pd.DataFrame(rows)
    lg = pm.position_rates(logs)          # league priors held fixed: only the player's own history may move
    base = pm.pregame_features(logs, lg)
    # Changing the last game's outcome must not change that game's own player inputs.
    logs.loc[(logs.player_id == 1) & (logs.game_id == 2025020011), "shots"] = 15
    bumped = pm.pregame_features(logs, lg)
    key = (base.player_id == 1) & (base.game_id == 2025020011)
    for col in ("rate_shots", "toi_exp", "rate_points"):
        assert bumped.loc[key, col].iloc[0] == pytest.approx(base.loc[key, col].iloc[0])
    # The steady 3-shot shooter projects above the 1-shot one.
    last = base[base.game_id == 2025020011].set_index("player_id")
    assert last.at[1, "lam_shots"] > last.at[2, "lam_shots"]


def _game():
    """A tiny game: home 1, 2 (skaters) and 9 (goalie) against away 5, 6 and 8."""
    spot = lambda pid, team, pos: {"playerId": pid, "teamId": team, "positionCode": pos,  # noqa: E731
                                   "firstName": {"default": "P"}, "lastName": {"default": str(pid)}}
    skater = lambda pid, toi, **kw: {"playerId": pid, "toi": toi, "goals": 0, "assists": 0, "points": 0, "sog": 0,  # noqa: E731
                                     "powerPlayGoals": 0, "hits": 0, "blockedShots": 0, **kw}
    box = {"id": 2026020001, "gameDate": "2026-10-01", "homeTeam": {"id": 10, "abbrev": "AAA"},
           "awayTeam": {"id": 20, "abbrev": "BBB"},
           "playerByGameStats": {
               "homeTeam": {"forwards": [skater(1, "20:00", goals=1, points=1, sog=2, powerPlayGoals=1, hits=3)],
                            "defense": [skater(2, "10:00", assists=1, points=1)], "goalies": [{"playerId": 9}]},
               "awayTeam": {"forwards": [skater(5, "20:00", blockedShots=1), skater(6, "00:00")], "defense": [], "goalies": [{"playerId": 8}]}}}
    play = lambda kind, code="1551", period="REG", **d: {  # noqa: E731
        "typeDescKey": kind, "situationCode": code, "periodDescriptor": {"periodType": period}, "details": d}
    pbp = {"rosterSpots": [spot(1, 10, "C"), spot(2, 10, "D"), spot(9, 10, "G"), spot(5, 20, "L"), spot(6, 20, "R"),
                           spot(8, 20, "G")],
           "plays": [play("shot-on-goal", shootingPlayerId=1), play("missed-shot", shootingPlayerId=1),
                     play("blocked-shot", shootingPlayerId=1, blockingPlayerId=5),
                     play("penalty", committedByPlayerId=5, drawnByPlayerId=2), play("faceoff", winningPlayerId=5),
                     play("goal", "1451", scoringPlayerId=1, assist1PlayerId=2, eventOwnerTeamId=10),
                     play("goal", period="SO", scoringPlayerId=1, eventOwnerTeamId=10), {"typeDescKey": "stoppage",
                                                                                       "periodDescriptor": {"periodType": "REG"}}]}
    return pbp, box


def test_skater_game_rows_from_the_game_pages():
    import fetch_skater_games as fsg
    pbp, box = _game()
    # Home 2 is off from 600 s: 2-on-1 before that, 1-on-1 after; away pulls its goalie for the last 100 s.
    shifts = pd.DataFrame({"player_id": [1, 2, 9, 5, 8], "start": [0, 0, 0, 0, 0], "end": [1200, 600, 1200, 1200, 1100]})
    df = pd.DataFrame(fsg.game_rows(pbp, box, shifts)).set_index("player_id")
    assert set(fsg.COLUMNS) == set(df.reset_index().columns)
    assert sorted(df.index) == [1, 2, 5]                              # goalies and 0:00 players have no row
    one = df.loc[1]
    assert (one.attempts, one.missed, one.blocked, one.shots, one.goals, one.pp_goals, one.pp_points) == (4, 1, 1, 2, 1, 1, 1)
    assert (one.team, one.opp, one.home, one.pos, one["name"], one.toi) == ("AAA", "BBB", 1, "C", "P 1", 20.0)
    assert df.at[2, "pp_points"] == 1 and df.at[2, "pen_drawn"] == 1 and df.at[5, "pen_taken"] == 1
    assert one.hits == 3 and df.at[5, "blocks"] == 1 and list(df["fow"]) == [0, 0, 1] and list(df["gwg"]) == [1, 0, 0]
    assert tuple(df.loc[1, ["ev_toi", "pp_toi", "sh_toi"]]) == (8.33, 11.67, 0.0)
    assert tuple(df.loc[5, ["ev_toi", "pp_toi", "sh_toi"]]) == (8.33, 0.0, 11.67)
    # No complete shift chart yet: the row is there, its splits are empty.
    df = pd.DataFrame(fsg.game_rows(pbp, box, None))
    assert len(df) == 3 and df[["ev_toi", "pp_toi", "sh_toi"]].isna().all().all()


def test_the_game_winner_is_the_first_goal_past_the_losers_total():
    import fetch_skater_games as fsg
    pbp, box = _game()                                                # 1-0 on a goal by 1, who also scores in the shootout
    goal = lambda scorer, team: {"typeDescKey": "goal", "situationCode": "1551", "periodDescriptor": {"periodType": "REG"},  # noqa: E731
                                 "details": {"scoringPlayerId": scorer, "eventOwnerTeamId": team}}
    winners = lambda *goals: list(pd.DataFrame(fsg.game_rows({**pbp, "plays": pbp["plays"] + list(goals)}, box, None))  # noqa: E731
                                  .set_index("player_id")["gwg"])     # players 1, 2, 5
    assert winners(goal(5, 20), goal(2, 10), goal(1, 10)) == [0, 1, 0]     # 3-1: the second goal
    assert winners(goal(5, 20)) == [0, 0, 0]                          # 1-1, settled in a shootout: nobody


def test_a_pulled_goalie_is_not_a_power_play():
    from fetch_skater_games import _on_power_play
    assert _on_power_play("1451", home=True) and not _on_power_play("1451", home=False)
    assert not _on_power_play("0651", home=False) and not _on_power_play("0651", home=True)     # 6 on 5
    assert _on_power_play("0641", home=False)                                                 # 6 on 4: a power play
    assert not _on_power_play("1331", home=True)


def test_skater_games_add_missing_games_and_keep_stored_ones(tmp_path, monkeypatch):
    import fetch_skater_games as fsg
    from season import START_YEAR, season_file
    gid = [START_YEAR * 1000000 + 20000 + n for n in (1, 2, 3)]
    monkeypatch.setattr(fsg, "pipeline_path", lambda f: str(tmp_path / f))
    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(tmp_path / "manifest.json"))
    pd.DataFrame({"game_id": gid, "game_date": ["2026-10-01", "2026-10-02", "2026-10-03"]}).to_csv(
        tmp_path / season_file("gamestats"), index=False)
    row = {c: 1 for c in fsg.COLUMNS} | {"name": "William Known", "team": "AAA", "opp": "BBB", "pos": "C"}
    stored = pd.DataFrame([{**row, "game_id": gid[0], "date": "2026-10-01"}])
    stored.to_csv(tmp_path / season_file("skater_games"), index=False)
    read = []

    def pages(url, **kw):
        read.append(int(url.split("/")[-2]))
        if read[-1] == gid[2]:
            raise fsg.HttpError(url, 503)
        pbp, box = _game()
        return pbp if url.endswith("play-by-play") else {**box, "id": gid[1], "gameDate": "2026-10-02"}
    monkeypatch.setattr(fsg, "get_json", pages)
    res = fsg.main(today=pd.Timestamp("2026-10-20").date())
    assert set(read) == {gid[1], gid[2]}                              # the stored game is not read again
    assert res["status"] == "fail" and res["reason"].startswith("1 finished game")   # one game's pages were down
    got = pd.read_csv(tmp_path / season_file("skater_games"))
    assert sorted(got.game_id.unique()) == gid[:2] and len(got) == 4
    assert set(got.loc[got.player_id == 1, "name"]) == {"William Known"}      # one spelling per player
    # A stored game with an empty column is read again.
    got.assign(ev_toi=1, pp_toi=1, sh_toi=1, fow=got["fow"].where(got.game_id != gid[0])).to_csv(
        tmp_path / season_file("skater_games"), index=False)
    read.clear()
    fsg.main(today=pd.Timestamp("2026-10-20").date())
    assert set(read) == {gid[0], gid[2]}


def test_rest_days_count_from_each_teams_last_game():
    logs = pd.DataFrame({"team": ["AAA", "AAA", "BBB"], "date": ["2026-10-01", "2026-10-04", "2026-10-02"]})
    assert prop_board._rest(logs, "2026-10-05") == {"AAA": 1, "BBB": 3}


def test_slate_prices_the_lineup_or_else_the_last_dressed_skaters():
    logs = pd.DataFrame({
        "game_id": [2026020001, 2026020001, 2026020001, 2026020005, 2026020005, 2025020900, 2026020002],
        "team":    ["AAA", "AAA", "AAA", "AAA", "AAA", "AAA", "BBB"],
        "player_id": [1, 2, 3, 1, 2, 4, 9],
        "prev":    [0, 0, 0, 0, 0, 1, 0]})
    lineups = {9: {"team": "BBB"}, 10: {"team": "BBB"}}
    d = prop_board._dressing(lineups, logs)
    # BBB posted a lineup: exactly it. AAA did not: who dressed in its latest game (3 was scratched,
    # 4 only played last season), not everyone who has played for it.
    assert d == {"BBB": {9, 10}, "AAA": {1, 2}}


def test_lineup_chart_keeps_slots_and_builds_pp_units(monkeypatch):
    lu = {"AAA": {"f1": [{"name": "Lw One", "pos": "lw", "ppUnit": 2}, {"name": "Cé Two", "pos": "c", "ppUnit": 1},
                         {"name": "Rw Three", "pos": "rw", "ppUnit": None}],
                  "d1": [{"name": "Ld Four", "pos": "ld", "ppUnit": 1}], "g": [{"name": "G", "pos": "g1"}]},
          "BBB": []}
    monkeypatch.setattr(prop_board, "read_json", lambda *a, **k: lu)
    chart = prop_board._lineup_chart({("ce two", "AAA"): 7, ("ld four", "AAA"): 9})
    # A skater without a log keeps his place on the line (id None); goalies and empty teams are dropped.
    assert chart == {"AAA": {"f1": [["LW", "Lw One", None], ["C", "Cé Two", 7], ["RW", "Rw Three", None]],
                             "d1": [["LD", "Ld Four", 9]],
                             "pp2": [["LW", "Lw One", None]], "pp1": [["C", "Cé Two", 7], ["LD", "Ld Four", 9]]}}


def test_posted_names_match_past_nicknames_and_namesakes():
    latest = pd.DataFrame([(1, "Zachary Bolduc", "MTL", "L"), (2, "Elias Pettersson", "VAN", "C"), (3, "Elias Pettersson", "VAN", "D"),
                           (4, "Will Smith", "SJS", "C"), (5, "Ryan Smith", "SJS", "L")], columns=["id", "name", "team", "pos"]).set_index("id")
    ids = prop_board._ids_by_name(latest)
    match = lambda name, pos, team: prop_board._match(ids, {"name": name, "pos": pos}, team)   # noqa: E731
    assert match("Zack Bolduc", "lw", "MTL") == 1
    assert (match("Elias Pettersson", "c", "VAN"), match("Elias Pettersson", "ld", "VAN")) == (2, 3)
    # Two forwards share the last name, or he plays elsewhere: no guess.
    assert match("Bill Smith", "c", "SJS") is None and match("Zack Bolduc", "lw", "SJS") is None


def test_allowed_is_split_by_position_and_ranked_in_every_window():
    rows, team_rows = [], []

    def night(i, tri, at_home, forwards, defence, faced, prev=0):
        gid = (2025 if prev else 2026) * 1_000_000 + 20000 + i + (500 if tri == "BBB" else 0)
        for pid, pos, shots in ((1, "C", forwards), (2, "D", defence)):
            rows.append({"game_id": gid, "date": f"2026-{10 + i // 28}-{i % 28 + 1:02d}", "player_id": pid, "opp": tri, "home": 1 - at_home, "pos": pos,
                         "shots": shots, "goals": 1, "assists": 0, "points": 1, "pp_points": 0, "prev": prev})
        team_rows.append({"team": {"AAA": "Aces", "BBB": "Bees"}[tri], "game_id": gid, "attempts_ag": 50, "xG_against": 3.0,
                          "pk_opportunities": faced, "pp_goals_against": 1})

    for i in range(24):   # Aces: 10 shots to forwards, 20 of late; 4 to defencemen; 3 of 4 penalties killed
        night(i, "AAA", i % 2, 20 if i >= 14 else 10, 4, 4)
    for i in range(5):    # Bees: five games, all on the road; 4 of 5 killed
        night(i, "BBB", 0, 12, 6, 5)
    night(0, "AAA", 1, 99, 99, 1, prev=1)   # last season stays out
    d = prop_board._allowed(pd.DataFrame(team_rows), pd.DataFrame(rows), {"Aces": "AAA", "Bees": "BBB"})
    assert d["windows"] == ["szn", "l20", "l10", "h", "a"]
    a, b = d["teams"]["AAA"], d["teams"]["BBB"]
    assert a["sogF"] == [[14.2, 1], [15.0, 1], [20.0, 1], [14.2, 1], [14.2, 1]]
    assert a["sogD"][0] == [4.0, 2] and b["sogD"][0] == [6.0, 1]
    # Ranked from the first game on; a window without games stays empty.
    assert b["sogF"] == [[12.0, 2], [12.0, 2], [12.0, 2], None, [12.0, 2]]
    # The penalty kill is pooled over the window and ranked from the best.
    assert a["pk"][:3] == [[75.0, 2, 72, 96], [75.0, 2, 60, 80], [75.0, 2, 30, 40]] and b["pk"][0] == [80.0, 1, 20, 25]
    assert prop_board._allowed(pd.DataFrame(), pd.DataFrame(), {})["teams"] == {}


def test_goalie_starts_leave_out_relief_and_say_who_was_replaced_and_what_went_in(tmp_path, monkeypatch):
    monkeypatch.setattr(prop_board, "public_path", lambda *p: str(tmp_path.joinpath("public", *p)))
    monkeypatch.setattr(prop_board, "pipeline_path", lambda *p: str(tmp_path.joinpath(*p)))
    (tmp_path / "public" / "pony").mkdir(parents=True)
    names = {"1": ["Jakub", "Dobeš"], "2": ["Sam", "Backup"], "3": ["Other", "Guy"]}

    def season(year, games):
        rows, stats = [], []
        for i, (starter, relief, seconds) in enumerate(games):
            gid = year * 1_000_000 + 20001 + i
            for pid, sa, ga, toi in ((starter, 20, 4, 3600 - seconds), *(((relief, 10, 0, seconds),) if relief else ())):
                rows.append([gid, pid, "MTL", "BOS", i % 2, sa, ga, 0.456, toi])
            rows.append([gid, 3, "BOS", "MTL", 1 - i % 2, 30, 2, 1.0, 3600])
            stats += [{"game_id": gid, "starting_goalie": " ".join(names[str(starter)])}, {"game_id": gid, "starting_goalie": "Other Guy"}]
        doc = {"goalie_cols": ["game", "player", "team", "opp", "home", "sa", "ga", "ps", "toi"], "goalies": rows, "players": names,
               "games": {str(r[0]): [f"{year}-10-{r[0] % 100:02d}"] for r in rows}}
        (tmp_path / "public" / "pony" / f"{year}{year + 1}.json").write_text(json.dumps(doc))
        pd.DataFrame(stats).to_csv(tmp_path / prop_board.season_file("gamestats", year), index=False)

    y = prop_board.START_YEAR
    season(y - 1, [(1, None, 0)] * 9)
    season(y, [(1, 2, 1500), (2, 1, 1500), (1, 2, 60)])   # pulled, then in relief, then off for a repair
    last = y * 1_000_000 + 20003
    # Out of order in the file; a miss and the other net's shots are not his.
    pd.DataFrame([[last, 9, 2, 10, 1, 1, 505], [last, 4, 1, 300, 1, 0, 506], [last, 2, 1, 100, 1, 0, 507], [last, 5, 1, 300, 1, 1, 505], [last, 3, 1, 200, 3, 1, 505]],
                 columns=["game_id", "event_id", "period", "time_seconds", "goalie_id", "is_goal", "event_type"]
                 ).to_csv(tmp_path / prop_board.season_file("shots", y), index=False)
    d = prop_board._starts({"Jakub Dobes", "Sam Backup", "New Kid"})
    dobes = d["goalies"]["Jakub Dobes"]
    assert [r[0] for r in dobes] == [f"{y - 1}-10-{i:02d}" for i in range(4, 10)] + [f"{y}-10-01", f"{y}-10-03"]
    assert dobes[-2] == [f"{y}-10-01", "BOS", 0, 20, 4, 0.46, y * 1_000_000 + 20001, 35, 1, []]
    assert dobes[-1] == [f"{y}-10-03", "BOS", 0, 20, 4, 0.46, last, 59, 0, [2, 3]]
    assert len(d["goalies"]["Sam Backup"]) == 1 and d["goalies"]["New Kid"] == []
    # Every start this season, both sides: 20 and 30 shots, 4 and 2 goals.
    assert d["avg"] == [25.0, 3.0]


def test_goalie_carries_regressed_gsax_when_rated():
    g = prop_board._goalie("X Y", "Confirmed", {"X Y": {"gsax_per_game": 0.2149}})
    assert g == {"name": "X Y", "status": "Confirmed", "gsax": 0.21}
    assert prop_board._goalie(None, None, {}) is None


# --- prereg_props_calib.json arms -------------------------------------------------------------

def _two_tier_logs(n_games=30):
    """A 22-minute forward who shoots a lot and a 10-minute forward who never does."""
    rows = []
    for i in range(n_games):
        for pid, team, opp, toi, shots in ((1, "AAA", "BBB", 22.0, 4), (2, "BBB", "AAA", 10.0, 0)):
            scored = int(i % 5 == 0 and pid == 1)
            rows.append({"game_id": 2025020000 + i, "date": f"2025-10-{i + 1:02d}", "player_id": pid,
                         "team": team, "opp": opp, "pos": "C", "toi": toi, "goals": scored,
                         "assists": 0, "points": scored, "shots": shots, "pp_points": 0})
    return pd.DataFrame(rows)


def test_toi_bands_split_forwards_and_defence_at_their_own_edges():
    assert list(pm.toi_band(["F", "F", "F", "F", "D", "D"], [11.9, 12.0, 17.9, 25.0, 19.9, 23.0])) == [0, 1, 2, 3, 1, 3]
    rates = pm.toi_band_rates(_two_tier_logs())
    assert rates[("F", 3)]["shots"] == pytest.approx(4 / 22) and rates[("F", 0)]["shots"] == 0.0


def test_struct_prior_pulls_a_depth_player_toward_depth_rates():
    logs = _two_tier_logs()
    base = pm.pregame_features(logs)
    assert pm.pregame_features(logs, prior="position")["lam_shots"].equals(base["lam_shots"])
    struct = pm.pregame_features(logs, prior="toi_band")

    def last(df):
        return df[df.game_id == df.game_id.max()].set_index("player_id")
    # The pooled prior lifts the 10-minute player and drags the 22-minute one; their own bands do not.
    assert last(struct).at[2, "rate_shots"] < last(base).at[2, "rate_shots"]
    assert last(struct).at[1, "rate_shots"] > last(base).at[1, "rate_shots"]
    with pytest.raises(ValueError):
        pm.pregame_features(logs, prior="nope")


def test_k2_shrink_pulls_harder_toward_the_prior_and_leaves_shots_alone():
    logs = _two_tier_logs()
    v1 = pm.pregame_features(logs)
    assert pm.pregame_features(logs, shrink="v1")["rate_goals"].equals(v1["rate_goals"])
    k2 = pm.pregame_features(logs, shrink="k2")

    def last(df):
        return df[df.game_id == df.game_id.max()].set_index("player_id")
    # Player 1 scores, player 2 never does: the heavier prior moves both toward the pooled rate.
    assert last(k2).at[1, "rate_goals"] < last(v1).at[1, "rate_goals"]
    assert last(k2).at[2, "rate_goals"] > last(v1).at[2, "rate_goals"]
    assert last(k2).at[1, "rate_points"] < last(v1).at[1, "rate_points"]
    assert k2["rate_shots"].equals(v1["rate_shots"])
    assert pm.ARMS["struct_cal_k2"] == ("toi_band", True, "k2") and pm.ARMS["struct_cal"] == ("toi_band", True, "v1")


def test_logit_shift_matches_the_hit_rate_and_shrinks():
    rng = np.random.default_rng(0)
    p = np.full(20000, 0.30)
    y = (rng.random(20000) < 0.25).astype(float)
    raw = pm.fit_logit_shift(p, y, v0=0.0)
    assert 1 / (1 + np.exp(-(np.log(0.3 / 0.7) + raw))) == pytest.approx(y.mean(), abs=1e-6)
    v = 20000 * 0.3 * 0.7
    assert pm.fit_logit_shift(p, y) == pytest.approx(raw * v / (v + pm.CAL_V0))
    assert pm.fit_logit_shift(p[:100], y[:100]) == 0.0          # below CAL_MIN_ROWS
    out = pm.apply_shifts(pd.DataFrame({"atg": [0.3, 0.5]}), {"atg": raw})
    assert out["atg"].iloc[0] == pytest.approx(y.mean(), abs=1e-6) and out["atg"].iloc[1] < 0.5


def test_calibration_shifts_use_only_rows_before_each_date():
    n = 6000
    dates = np.repeat([f"2025-11-{d:02d}" for d in range(1, 7)], n // 6)
    fair = pd.DataFrame({k: np.full(n, 0.3) for k, _, _ in pm.PROPS})
    y = pd.DataFrame({k: (np.arange(n) % 4 == 0).astype(float) for k, _, _ in pm.PROPS})
    targets = ["2025-11-05", "2025-11-03"]
    sh = pm.calibration_shifts(dates, fair, y, targets, window=3000, min_rows=1000)
    y2 = y.copy()
    y2.loc[dates >= "2025-11-05", :] = 1.0                  # outcomes on / after the target date
    pd.testing.assert_frame_equal(sh, pm.calibration_shifts(dates, fair, y2, targets, window=3000, min_rows=1000))
    assert (sh < 0).all().all()                              # 25% hit rate under a 30% price: shift down
    assert pm.calibration_shifts(dates, fair, y, ["2025-11-01"])["atg"].iloc[0] == 0.0   # empty window


def test_selection_rule_needs_one_se_and_prefers_the_simpler_arm():
    import tools.backtest_props as bt

    def r(d, se):
        return {"pooled_dev": {"d": d, "se": se}}
    assert bt.select({"cal": r(-0.0010, 0.0002), "struct": r(-0.0010, 0.0002), "struct_cal": r(-0.00104, 0.0002)}) == "cal"
    assert bt.select({"cal": r(-0.0010, 0.0002), "struct_cal": r(-0.0020, 0.0002)}) == "struct_cal"
    assert bt.select({"cal": r(-0.0001, 0.0002), "struct": r(0.001, 0.0001)}) is None


def test_holdout_look_is_owner_only_and_single(tmp_path):
    import tools.backtest_props as bt
    log, dev, out = tmp_path / "out" / "look.jsonl", tmp_path / "dev.json", tmp_path / "ho.json"

    def fake(cand):
        return {"H1": {"n": 1, "d": -0.001, "se": 0.0005}, "pass": True}
    kw = dict(log_path=str(log), dev_path=str(dev), out_path=str(out), scorer=fake)
    with pytest.raises(SystemExit):
        bt.holdout_look(False, **kw)                         # no --owner-look
    with pytest.raises(SystemExit):
        bt.holdout_look(True, **kw)                          # no dev result yet
    dev.write_text('{"candidate": "cal"}')
    assert bt.holdout_look(True, **kw)["pass"] is True
    with pytest.raises(SystemExit):
        bt.holdout_look(True, **kw)                          # second look refused
    assert len(log.read_text().splitlines()) == 2            # 'started' + result
    # Each question has its own look: props_calib's does not block props_shrink's.
    dev.write_text('{"candidate": "struct_cal_k2"}')
    assert bt.holdout_look(True, question="props_shrink", **kw)["pass"] is True
    with pytest.raises(SystemExit):
        bt.holdout_look(True, question="props_shrink", **kw)
    assert [json.loads(x)["question"] for x in log.read_text().splitlines()] == ["props_calib"] * 2 + ["props_shrink"] * 2
    assert bt.QUESTIONS["props_shrink"]["ref"] == "struct_cal"


def test_calibrated_board_leaves_graded_rows_and_needs_a_full_window():
    feats = pd.DataFrame({"game_id": [2025020001] * 3 + [2025020099], "date": ["2025-10-01"] * 3 + ["2025-10-02"],
                          "shots": [1, 3, 0, np.nan], "goals": [0, 1, 0, np.nan], "assists": [0, 0, 1, np.nan],
                          "points": [0, 1, 1, np.nan], "pp_points": [0, 0, 0, np.nan]})
    fair = pd.DataFrame({k: [0.4] * 4 for k, _, _ in prop_board.BOARD_PROPS})
    pd.testing.assert_frame_equal(prop_board._calibrated(feats, fair, "2025-10-02"), fair)   # < CAL_MIN_ROWS
    assert prop_board.ARM == pm.DEFAULT_ARM == "struct_cal_k2"   # promoted 2026-11-23 (struct_cal: 2026-10-14)
