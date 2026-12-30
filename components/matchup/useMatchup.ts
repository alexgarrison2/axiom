import { useEffect, useMemo, useState } from 'react';
import type { Prediction, RecentGame, Side } from '@/types/prediction';
import { DEPLOY, loadJson } from '@/lib/client-data';
import { buildEntries, entriesLike, fmtRecord, recordOf } from '@/lib/matchup/form';
import {
    MIN_GP,
    filterGames,
    sideValues,
    tonightRest,
    unpackTeamGames,
    type LastKey,
    type LeagueReference,
    type MatchupGame,
    type SideFilter,
    type TeamGamesPayload,
} from '@/lib/matchup/matchup-stats';
import type { DetailsState } from './DetailsLoading';

const NO_RECENT: RecentGame[] = [];
/** Games on a team's strip. */
export const GAMES = 10;

export const leagueRefUrl = `/api/matchup-stats/league?v=${DEPLOY}`;
export const teamGamesUrl = (tri: string) => `/api/matchup-stats/team/${tri}?v=${DEPLOY}`;

/** The situations a reader can narrow the sheet to, each team by its own tonight. */
export interface Spot {
    venue: boolean;
    rest: boolean;
    starter: boolean;
}

/**
 * Both teams' games and what they add up to under the situations picked: the tornado's numbers, the record and
 * the games themselves all come from here, so they always count the same nights.
 */
export function useMatchup(p: Prediction, state: DetailsState) {
    const away = p.away.team.triCode;
    const home = p.home.team.triCode;
    const [games, setGames] = useState<Record<Side, MatchupGame[]> | 'error' | null>(null);
    const [league, setLeague] = useState<LeagueReference | 'error' | null>(null);
    const [spot, setSpot] = useState<Spot>({ venue: false, rest: false, starter: false });
    const [last, setLast] = useState<LastKey>('all');

    useEffect(() => {
        let live = true;
        Promise.all([loadJson<TeamGamesPayload>(teamGamesUrl(away)), loadJson<TeamGamesPayload>(teamGamesUrl(home))]).then(
            ([a, h]) => live && setGames({ away: unpackTeamGames(a), home: unpackTeamGames(h) }),
            () => live && setGames('error'),
        );
        loadJson<LeagueReference>(leagueRefUrl).then(
            l => live && setLeague(l),
            () => live && setLeague('error'),
        );
        return () => {
            live = false;
        };
    }, [away, home]);

    const details = state.status === 'ready' ? state.data : null;
    const sides = useMemo(() => {
        const one = (side: Side) => {
            const mine = games && games !== 'error' ? games[side] : [];
            const tri = p[side].team.triCode;
            const rest = tonightRest(mine, p.date, p[side].restDays, p.id);
            const filter: SideFilter = { location: spot.venue ? (side === 'home' ? 'home' : 'road') : 'all', rest: spot.rest ? rest : 'all', starter: spot.starter ? p[side].goalie : null, last };
            const picked = filterGames(mine, filter, p.id);
            // Games the schedule feed (hourly) says were played that the game log (daily) does not hold yet.
            const logged = mine.filter(g => g.row.type === 2 && g.row.id !== p.id && g.row.date < p.date).length;
            const all = games && games !== 'error' && (details || state.status === 'error') ? buildEntries(mine, details?.[side].recent ?? NO_RECENT, p.id, p.date, Infinity) : null;
            const counted = all && entriesLike(all, filter);
            return {
                rest,
                filter,
                values: sideValues(tri, picked),
                // The team's own entry in the league reference (same games, no starter filter, tonight's kept): the side stands in for it, so a filtered side ranks among the other 31.
                own: sideValues(tri, filterGames(mine, { ...filter, starter: null })),
                gp: picked.length,
                thin: picked.length < (last === 'all' ? MIN_GP : last),
                record: fmtRecord(recordOf(picked)),
                pending: Math.max(0, (p[side].gp ?? 0) - logged),
                /** Every game this season, newest first. */
                all,
                /** The games drawn, newest first. A window keeps ten on the strip too: those the numbers leave out step back. */
                strip: counted && (last === 'all' ? counted : entriesLike(all, { ...filter, last: 'all', starter: null })).slice(0, GAMES),
                counted,
            };
        };
        return { away: one('away'), home: one('home') };
    }, [games, details, state.status, spot, last, p]);

    const failed = games === 'error' || league === 'error';
    return {
        sides,
        league: league === 'error' ? null : league,
        gamesFailed: games === 'error',
        failed,
        loading: !failed && !(games && league),
        spot,
        setSpot,
        last,
        setLast,
    };
}

export type Matchup = ReturnType<typeof useMatchup>;
