/**
 * The goals of one game in the NHL score feed, trimmed for the live goal strip.
 * Runs on the server (app/api/scores trimGame).
 */
import { clockSeconds, formatClock, INTERMISSION, otLengthOf, periodLength, readClock } from '@/lib/game/clock';
import type { LiveGame, LiveGoal } from './lifecycle';

export interface NhlGoal {
    period?: number;
    periodDescriptor?: { number?: number; periodType?: string };
    timeInPeriod?: string;
    name?: { default?: string };
    assists?: { name?: { default?: string } }[];
    teamAbbrev?: string | { default?: string };
    awayScore?: number;
    homeScore?: number;
    strength?: string;
    goalModifier?: string;
}

const TAGS: Record<string, string> = { pp: 'PP', sh: 'SH', 'empty-net': 'EN', 'penalty-shot': 'PS' };

/** Real seconds for each second on the clock, stoppages included: a period takes about 38 minutes. */
const PACE = 1.9;
/** The puck drops this long after the listed start. */
const LATE_START = 480;

const last = (name: string) => name.replace(/^(\S+\.\s*)+/, '');

/** Last names ("Schenn, Schaefer"), with the initial where the goal has two of them (the Hughes brothers). */
function assistNames(assists: string[], scorer: string): string[] {
    const all = [scorer, ...assists].map(last);
    return assists.map(a => (all.filter(l => l === last(a)).length > 1 ? a : last(a)));
}

/** Seconds of game clock, and about how many real seconds, from the opening face-off to `t` seconds into a period. */
function elapsed(period: number, t: number, otLength: number): { game: number; real: number } {
    let game = t;
    let real = t * PACE;
    for (let p = 1; p < period; p++) {
        const length = periodLength(p, otLength);
        game += length;
        // Regular-season overtime follows a short break.
        real += length * PACE + (p >= 3 && otLength < 1200 ? 120 : INTERMISSION);
    }
    return { game, real };
}

/** Seconds of play after a goal before no assist means unassisted: the feed names the scorer first, the assists later. */
const SCORERS_SEC = 60;

/** How far a live game is, as `elapsed`; null for any other game. */
function standing(game: LiveGame, otLength: number): { game: number; real: number } | null {
    if ((game.state === 'LIVE' || game.state === 'CRIT') && game.period != null) {
        const length = periodLength(game.period, otLength);
        const c = readClock(game.period, game.clock, game.intermission, length);
        const played = c.intermission ? length : c.seconds != null ? length - c.seconds : null;
        if (played != null) {
            const at = elapsed(c.period, played, otLength);
            return { game: at.game, real: at.real + (c.breakLeft != null ? Math.max(0, INTERMISSION - c.breakLeft) : 0) };
        }
    }
    return null;
}

/**
 * Oldest first. A shootout is one goal, the decider, once the game is over:
 * it is the only one the score counts.
 */
export function parseGoals(goals: NhlGoal[], game: LiveGame, homeTri: string | undefined, start?: string, now = Date.now()): LiveGoal[] {
    const otLength = otLengthOf(game.id);
    const live = standing(game, otLength);
    // The opening face-off, in epoch seconds: back from where the clock of a live game stands, else the listed start.
    const drop = live ? now / 1000 - live.real : (Date.parse(start ?? '') || 0) / 1000 + LATE_START;
    const over = game.state === 'FINAL' || game.state === 'OFF';
    const isShootout = (g: NhlGoal) => g.periodDescriptor?.periodType === 'SO';
    const decider = over ? goals.filter(isShootout).at(-1) : undefined;
    return goals.flatMap(g => {
        const period = g.periodDescriptor?.number ?? g.period;
        const tri = typeof g.teamAbbrev === 'string' ? g.teamAbbrev : g.teamAbbrev?.default;
        const shootout = isShootout(g);
        if (!period || !tri || g.awayScore == null || g.homeScore == null || (shootout && g !== decider)) return [];
        const t = shootout ? 0 : clockSeconds(g.timeInPeriod) ?? 0;
        const { game: sec, real } = elapsed(period, t, otLength);
        const who = g.name?.default ?? '';
        const assists = assistNames((g.assists ?? []).flatMap(a => a.name?.default ?? []), who);
        const name = period <= 3 ? `P${period}` : period === 4 ? 'OT' : `${period - 3}OT`;
        return [
            {
                side: tri === homeTri ? 'home' : 'away',
                away: g.awayScore,
                home: g.homeScore,
                when: shootout ? 'SO' : `${name} ${formatClock(t)}`,
                sec,
                at: Math.round(drop + real),
                who,
                assists,
                ...(!assists.length && live && live.game - sec < SCORERS_SEC && { pending: true }),
                tags: [g.strength, g.goalModifier].flatMap(x => TAGS[x ?? ''] ?? []),
            } satisfies LiveGoal,
        ];
    });
}
