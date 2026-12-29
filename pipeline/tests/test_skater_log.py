"""Each skater's own game file for the opened row on /props."""
import json

import pandas as pd

import skater_log


def _game(gid, date, pid=1, team="AAA", opp="BBB", home=1, shots=3, ixg=0.25):
    return {"game_id": gid, "date": date, "player_id": pid, "team": team, "opp": opp, "home": home, "toi": 18.04, "goals": 1, "assists": 0,
            "points": 1, "shots": shots, "pp_goals": 0, "pp_points": 0, "attempts": shots + 2, "pp_toi": 2.5, "ixg": ixg}


def _files(tmp_path, monkeypatch, archive=(), shots=()):
    for name, rows in (("GAMES_FILE", archive), ("SHOTS_FILE", shots)):
        path = tmp_path / f"{name}.csv"
        if rows:
            pd.DataFrame(rows).to_csv(path, index=False)
        monkeypatch.setattr(skater_log, name, str(path))
    monkeypatch.setattr(skater_log, "OUT_DIR", str(tmp_path / "skater_log"))


def test_a_day_game_starts_before_five_at_the_rink():
    assert [skater_log.is_day(t) for t in ("12:30", "16:59", "17:00", "19:00", None)] == [1, 1, 0, 0, None]


def test_load_joins_the_seasons_and_marks_time_and_rest(tmp_path, monkeypatch):
    old = [{k: v for k, v in _game(2022020001, "2022-10-12").items() if k != "ixg"}, {k: v for k, v in _game(2022020002, "2022-10-14", pid=2).items() if k != "ixg"},
           {k: v for k, v in _game(2022020003, "2022-10-20").items() if k != "ixg"}]
    shots = [{"game_id": 2022020001, "player_id": 1, "xG": 0.1}, {"game_id": 2022020001, "player_id": 1, "xG": 0.2}, {"game_id": 2022020002, "player_id": 9, "xG": 0.3}]
    _files(tmp_path, monkeypatch, old, shots)
    recent = pd.DataFrame([_game(2026020002, "2026-10-09", home=0), _game(2026020001, "2026-10-08")])
    out = skater_log.load(recent, {2022020001: "13:00", 2026020001: "19:00"})
    assert list(out["game_id"]) == [2022020001, 2022020002, 2022020003, 2026020001, 2026020002]
    # Unblocked attempts summed; none in a scraped game is 0, a game the scrape missed stays unknown.
    assert [None if pd.isna(v) else round(v, 2) for v in out["ixg"]] == [0.3, 0.0, None, 0.25, 0.25]
    assert [None if pd.isna(v) else int(v) for v in out["day"]] == [1, None, None, 0, None]
    assert list(out["b2b"]) == [0, 0, 0, 0, 1]
    assert skater_log.rows(out)[0] == ["2022-10-12", "BBB", 1, 18.0, 1, 0, 3, 0, 5, 2022020001, "AAA", 2.5, 0.3, 0, 1, 0]
    assert skater_log.rows(out)[2][12] is None


def test_only_the_files_of_skaters_who_played_are_written(tmp_path, monkeypatch):
    _files(tmp_path, monkeypatch)
    games = [_game(2026020001, "2026-10-08"), _game(2026020001, "2026-10-08", pid=2), _game(2026020001, "2026-10-08", pid=3)]
    assert skater_log.write([1, 2], skater_log.load(pd.DataFrame(games), {})) == 2
    assert skater_log.write([1, 2], skater_log.load(pd.DataFrame(games), {})) == 0
    games.append(_game(2026020009, "2026-10-10", pid=2))
    assert skater_log.write([1, 2], skater_log.load(pd.DataFrame(games), {})) == 1
    out = tmp_path / "skater_log"
    assert sorted(p.name for p in out.iterdir()) == ["1.json", "2.json"]
    assert [g[0] for g in json.loads((out / "2.json").read_text())["games"]] == ["2026-10-08", "2026-10-10"]
