import type { BreakdownPayload, SeasonGame } from '@/components/team/TeamBreakdown';
import { loadPonySeason } from '@/lib/pony/data';
import { leagueRates } from '@/lib/pony/team-rates';
import { jsonResponse } from '@/utils/team-stats/http';
import { isTeamSeason, TEAM_SEASONS } from '@/utils/team-stats/season';
import { isTeamTricode, TEAM_TRICODES } from '@/utils/team-stats/teams';

/** What a team's Breakdown tab needs for a given season (this season or last), prerendered. */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
    return TEAM_TRICODES.flatMap(teamAbbr => TEAM_SEASONS.map(season => ({ teamAbbr, season })));
}

/**
 * The team's games the tab can merge (built by scripts/pony_scores.ts), numbered
 * from 1, and the league's per-game rates for ranking them.
 */
function buildBreakdown(tri: string, season: string): BreakdownPayload {
    const data = loadPonySeason(season);
    if (!data) return { games: [], league: null };
    // The goalie credited with each game's decision, for the season goalie cards' W-L-OT.
    const decisions = new Map<number, SeasonGame['decision']>();
    for (const r of data.goalies) if (r.team === tri && r.box?.decision) decisions.set(r.game, { goalie: r.player, result: r.box.decision });
    const games = [...data.games.values()]
        .filter(g => g.away === tri || g.home === tri)
        .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
        .map((g, i): SeasonGame => {
            const home = g.home === tri;
            const gf = home ? g.homeScore : g.awayScore;
            const ga = home ? g.awayScore : g.homeScore;
            return { id: g.id, num: i + 1, date: g.date, opp: home ? g.away : g.home, home, gf, ga, result: gf > ga ? 'W' : g.outcome !== 'REG' ? 'OTL' : 'L', decision: decisions.get(g.id) ?? null };
        });
    return { games, league: leagueRates(data, tri) };
}

export async function GET(_request: Request, { params }: { params: Promise<{ teamAbbr: string; season: string }> }) {
    const { teamAbbr, season } = await params;
    if (!isTeamTricode(teamAbbr) || !isTeamSeason(season)) return jsonResponse({ error: 'Not found' }, 404);
    return jsonResponse(buildBreakdown(teamAbbr, season));
}
