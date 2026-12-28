"""fetch_goalie_playoff_career_stats: career playoff lines from the goalies' own NHL pages."""
import json
from types import SimpleNamespace

import pytest

import fetch_goalie_playoff_career_stats as P
from fetch_player_bio import NHL_TEAMS
from http_utils import HttpError


def _page(first, last, playoffs=None):
    totals = {"regularSeason": {"gamesPlayed": 60}, **({"playoffs": playoffs} if playoffs else {})}
    return {"firstName": {"default": first, "cs": "x"}, "lastName": {"default": last}, "careerTotals": totals}


PAGES = {
    8475683: _page("Sergei", "Bobrovsky", {
        "gamesPlayed": 117, "wins": 61, "losses": 50, "otLosses": 0, "shutouts": 6, "shotsAgainst": 3368,
        "goalsAgainst": 313, "savePctg": 0.907067, "goalsAgainstAvg": 2.713284, "timeOnIce": "6921:30"}),
    # No decision: season lines on these pages then leave wins and losses out, so allow it here too.
    2: _page("Leevi", "Meriläinen", {"gamesPlayed": 1, "shutouts": 0, "savePctg": 1.0, "goalsAgainstAvg": 0.0}),
    3: _page("Regular", "Season"),
    4: {"firstName": {"default": "No"}, "lastName": {"default": "Games"}},      # never played in the NHL
}


@pytest.fixture
def setup(tmp_path, monkeypatch):
    files = [tmp_path / "pipeline.json", tmp_path / "public.json"]
    for f in files:
        f.write_text("stored")
    rosters = {tri: {"goalies": []} for tri in NHL_TEAMS}
    rosters["TOR"]["goalies"] = [{"id": 8475683}, {"id": 3}]
    rosters["OTT"]["goalies"] = [{"id": 2}, {"id": 4}]
    pages = dict(PAGES)

    def get_json(url, **kw):
        pid = int(url.split("/player/")[1].split("/")[0])
        if pid not in pages:
            raise HttpError(url, 503)
        return pages[pid]

    monkeypatch.setenv("PONYXG_MANIFEST_FILE", str(tmp_path / "manifest.json"))
    monkeypatch.setattr(P, "OUTPUT_FILES", [str(f) for f in files])
    monkeypatch.setattr(P, "fetch_rosters", lambda: rosters)
    monkeypatch.setattr(P, "get_json", get_json)
    monkeypatch.setattr(P, "RateLimiter", lambda rps: SimpleNamespace(wait=lambda: None))
    return SimpleNamespace(files=files, rosters=rosters, pages=pages)


def test_lines_of_rostered_goalies_with_playoff_games(setup):
    assert P.main(force=True) == {"status": "ok", "rows_written": 2}
    for f in setup.files:
        assert json.loads(f.read_text()) == {
            "Sergei Bobrovsky": {"record": "61-50", "gp": 117, "sv_pct": 0.9071, "gaa": 2.713, "shutouts": 6,
                                 "display": "61-50 | .907 | 2.71"},
            "Leevi Merilainen": {"record": "0-0", "gp": 1, "sv_pct": 1.0, "gaa": 0.0, "shutouts": 0,
                                 "display": "0-0 | 1.000 | 0.00"}}


def test_a_missing_roster_or_page_keeps_the_stored_files(setup):
    del setup.pages[8475683]
    with pytest.raises(HttpError):
        P.main(force=True)
    del setup.rosters["SEA"]
    assert P.main(force=True)["status"] == "fail"
    assert [f.read_text() for f in setup.files] == ["stored", "stored"]
