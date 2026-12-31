import 'server-only';
import type { GameState } from '@/types/prediction';
import { parseGoals, type NhlGoal } from './goals';
import type { LiveGame } from './lifecycle';

/** The NHL score feed (api-web /v1/score/{date}), trimmed to what the page shows. */
const STATES = new Set<GameState>(['FUT', 'PRE', 'LIVE', 'CRIT', 'FINAL', 'OFF']);

interface NhlSide {
    abbrev?: string;
    score?: number;
    sog?: number;
}

interface NhlGame {
    id?: number;
    gameState?: string;
    startTimeUTC?: string;
    period?: number;
    periodDescriptor?: { number?: number; periodType?: string };
    clock?: { timeRemaining?: string; inIntermission?: boolean };
    gameOutcome?: { lastPeriodType?: string };
    awayTeam?: NhlSide;
    homeTeam?: NhlSide;
    goals?: NhlGoal[];
}

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function trimGame(g: NhlGame): LiveGame | null {
    if (!g?.id) return null;
    const state = (STATES.has(g.gameState as GameState) ? g.gameState : 'FUT') as GameState;
    const started = state !== 'FUT' && state !== 'PRE';
    const game: LiveGame = {
        id: String(g.id),
        state,
        period: started ? n(g.periodDescriptor?.number ?? g.period) : null,
        periodType: started ? g.periodDescriptor?.periodType ?? null : null,
        clock: started ? g.clock?.timeRemaining ?? null : null,
        intermission: !!g.clock?.inIntermission,
        lastPeriodType: g.gameOutcome?.lastPeriodType ?? null,
        away: { score: started ? n(g.awayTeam?.score) : null, sog: started ? n(g.awayTeam?.sog) : null },
        home: { score: started ? n(g.homeTeam?.score) : null, sog: started ? n(g.homeTeam?.sog) : null },
    };
    if (started && Array.isArray(g.goals)) game.goals = parseGoals(g.goals, game, g.homeTeam?.abbrev, g.startTimeUTC);
    return game;
}

/** A day this far back is settled (finals turn OFF within hours). */
const SETTLED_DAYS = 2;
export const isSettled = (date: string) => (Date.now() - Date.parse(`${date}T00:00:00Z`)) / 86_400_000 > SETTLED_DAYS;

/*
 * Next's data cache answers with its last copy, however old, and refreshes
 * behind it: every goal would show one poll late, and the first visit of the
 * night would open on scores from hours ago. So a day that is still moving is
 * read from the NHL and kept here for a few seconds; only settled days go in
 * the data cache.
 */
const FRESH_MS = 15_000;
const kept = new Map<string, { at: number; games: Promise<LiveGame[]> }>();

async function read(date: string): Promise<LiveGame[]> {
    const res = await fetch(`https://api-web.nhle.com/v1/score/${date}`, {
        ...(isSettled(date) ? { next: { revalidate: 86_400 } } : { cache: 'no-store' }),
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'pony-xg (live scores)' },
    });
    if (!res.ok) throw new Error(`NHL API ${res.status} for ${date}`);
    const body = (await res.json()) as { games?: NhlGame[] };
    return (body.games ?? []).map(g => trimGame(g)).filter((g): g is LiveGame => g !== null);
}

/** Every game of one day. Rejects when the feed is down. */
export function dayScores(date: string): Promise<LiveGame[]> {
    const last = kept.get(date);
    if (last && Date.now() - last.at < FRESH_MS) return last.games;
    const games = read(date);
    if (kept.size > 8) kept.clear();
    kept.set(date, { at: Date.now(), games });
    games.catch(() => kept.delete(date));
    return games;
}
