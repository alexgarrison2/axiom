"""
fetch_goalie_playoff_career_stats.py
Career playoff line of every goalie on a current NHL roster, from his own NHL page
(api-web /v1/player/{id}/landing, careerTotals.playoffs).
Outputs: pipeline/goalie_playoff_career_stats.json
         public/data/goalie_playoff_career_stats.json

Format: { "Goalie Full Name": { "record": "W-L", "gp": N, "sv_pct": 0.XXX, "gaa": X.XX, "shutouts": N, "display": "W-L | .XXX | X.XX" } }

Names carry no accents, as the starting-goalie sources spell them. A goalie with no
playoff games has no line.
"""

from bu.lake.ratelimit import RateLimiter
from fetch_nhl_goalie_stats import _name
from fetch_player_bio import NHL_TEAMS, fetch_rosters
from http_utils import get_json
from io_utils import atomic_write_json
from paths import pipeline_path, public_path

PAGE_URL = "https://api-web.nhle.com/v1/player/{pid}/landing"
OUTPUT_FILES = (pipeline_path("goalie_playoff_career_stats.json"), public_path("goalie_playoff_career_stats.json"))


def playoff_line(page: dict) -> dict | None:
    """The career playoff line on a goalie's NHL page (None without a playoff game)."""
    t = (page.get("careerTotals") or {}).get("playoffs") or {}
    if not t.get("gamesPlayed"):
        return None
    record = f"{t.get('wins') or 0}-{t.get('losses') or 0}"
    svp, gaa = t.get("savePctg") or 0, t.get("goalsAgainstAvg") or 0
    return {
        "record":   record,
        "gp":       t["gamesPlayed"],
        "sv_pct":   round(svp, 4),
        "gaa":      round(gaa, 3),
        "shutouts": t.get("shutouts") or 0,
        "display":  f"{record} | {f'{svp:.3f}'.lstrip('0')} | {gaa:.2f}",
    }


def main(force: bool = False):
    print("=== Fetching goalie career playoff stats ===")
    # The career playoff line is only shown for playoff games, and it only
    # changes when playoff games are played: skip outside the postseason.
    if not force:
        from season_context import postseason_games_exist
        if not postseason_games_exist():
            print("  No postseason games on the schedule — skipping.")
            return {"status": "skip", "reason": "no postseason games"}
    rosters = fetch_rosters()
    if len(rosters) < len(NHL_TEAMS):
        return {"status": "fail", "reason": f"only {len(rosters)}/{len(NHL_TEAMS)} rosters"}

    # A page that cannot be read raises, so the files are rewritten whole or not at all.
    limiter, result = RateLimiter(2), {}
    for pid in sorted({g["id"] for r in rosters.values() for g in r.get("goalies") or []}):
        limiter.wait()
        page = get_json(PAGE_URL.format(pid=pid), ua="plain")
        line = playoff_line(page)
        if line:
            result[_name(page)] = line

    for path in OUTPUT_FILES:
        atomic_write_json(path, result, min_items=1, raise_on_fail=True)
    print(f"  ✓ {len(result)} goalies saved → {OUTPUT_FILES[-1]}")
    print("=== Done ===")
    return {"status": "ok", "rows_written": len(result)}


if __name__ == '__main__':
    import sys
    main(force="--force" in sys.argv)
