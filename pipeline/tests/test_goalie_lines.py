"""fetch_nhl_goalie_stats: season lines summed over the NHL club pages."""
import json

import fetch_nhl_goalie_stats as G
from season import PREV_SEASON_ID, SEASON_ID


def _row(pid, first, last, gp, w, l, ot, sa, sv, toi):
    return {"playerId": pid, "firstName": {"default": first}, "lastName": {"default": last}, "gamesPlayed": gp, "wins": w,
            "losses": l, "overtimeLosses": ot, "shotsAgainst": sa, "saves": sv, "goalsAgainst": sa - sv, "timeOnIce": toi}


def _setup(tmp_path, monkeypatch, clubs, stored=None):
    monkeypatch.setattr(G, "LINES_FILE", str(tmp_path / "lines.json"))
    monkeypatch.setattr(G, "LEGACY_FILE", str(tmp_path / "legacy.json"))
    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(tmp_path / "manifest.json"))
    monkeypatch.setattr(G, "_club", lambda tri, season_id: clubs.get((tri, season_id), []))
    if stored:
        (tmp_path / "lines.json").write_text(json.dumps(stored))
    return lambda: json.loads((tmp_path / "lines.json").read_text())["goalies"]


def test_traded_goalie_is_one_line_and_names_have_no_accents(tmp_path, monkeypatch):
    lines = _setup(tmp_path, monkeypatch, {
        ("BUF", SEASON_ID): [_row(1, "Alex", "Lyon", 5, 0, 3, 1, 136, 122, 16260), _row(2, "No", "Games", 0, 0, 0, 0, 0, 0, 0)],
        ("SEA", SEASON_ID): [_row(1, "Alex", "Lyon", 3, 2, 1, 0, 64, 60, 10740)],
        ("OTT", PREV_SEASON_ID): [_row(3, "Leevi", "Meriläinen", 20, 8, 10, 1, 500, 430, 72000)]})
    assert G.fetch_nhl_goalie_stats()["status"] == "ok"
    assert lines() == {
        "Alex Lyon": {"cur": {"w": 2, "l": 4, "ot": 1, "svpct": 0.91, "gaa": 2.4, "gp": 8}, "prev": None},
        "Leevi Merilainen": {"cur": None, "prev": {"w": 8, "l": 10, "ot": 1, "svpct": 0.86, "gaa": 3.5, "gp": 20}}}


def test_empty_club_pages_never_erase_stored_lines(tmp_path, monkeypatch):
    line = {"w": 1, "l": 0, "ot": 0, "svpct": 0.9, "gaa": 2.0, "gp": 1}
    stored = {"season_id": SEASON_ID, "prev_season_id": PREV_SEASON_ID, "goalies": {"A B": {"cur": line, "prev": line}}}
    lines = _setup(tmp_path, monkeypatch, {}, stored)
    assert G.fetch_nhl_goalie_stats()["status"] == "fail"
    assert lines() == stored["goalies"]
