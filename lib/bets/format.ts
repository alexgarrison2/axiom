import { otLengthOf, periodLength, readClock } from '@/lib/game/clock';
import { lastName } from '@/lib/matchup/format';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import type { GradedLeg, Leg, Per, Stat, Who } from './types';

const STAT: Record<Stat, string> = {
    goals: 'G',
    assists: 'AST',
    points: 'PTS',
    shots: 'SOG',
    hits: 'HIT',
    blocks: 'BLK',
    saves: 'SV',
    goalsAgainst: 'GA',
    giveaways: 'GVA',
    takeaways: 'TKA',
    pim: 'PIM',
    plusMinus: '+/−',
    toi: 'MIN',
    ppGoals: 'PPG',
    ppPoints: 'PPP',
    shGoals: 'SHG',
    attempts: 'ATT',
    faceoffs: 'FOW',
    penalties: 'PEN',
};

const PER: Record<Per, string> = { game: '', regulation: 'REG', p1: 'P1', p2: 'P2', p3: 'P3', ot: 'OT' };
const EVENT = { overtime: 'Overtime', shootout: 'Shootout', emptyNetGoal: 'Empty-net goal', fight: 'Fight' };

const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

/** Smallest count that wins an over: 0.5 → 1, 3 → 4. */
export const overTarget = (line: number) => Math.floor(line) + 1;

export const decimal = (american: number) => 1 + (american > 0 ? american / 100 : 100 / -american);

/** Goals by both teams (or a whole slate). */
const isTotal = (leg: Leg) => leg.kind === 'count' && leg.of.length > 1 && leg.of.every(w => !w.playerId) && leg.stats.join() === 'goals';

/** A team against the other on goals: moneylines, puck lines, draws. */
const isMargin = (leg: Leg) => leg.kind === 'count' && !!leg.minus?.length && !leg.of[0]?.playerId;

/** One player has his whole name; several, or the other man in a head-to-head (`short`), only the last. */
function names(whos: Who[], short = whos.length > 1): string {
    return whos.map(w => (w.name && short ? lastName(w.name) : (w.name ?? w.tri))).join(' + ');
}

const gameName = (leg: Leg) => (leg.games.length === 1 ? `${leg.games[0].away} @ ${leg.games[0].home}` : `${leg.games.length} games`);

/** Who the leg is on: the player(s), the team, or the game. */
export function legName(leg: Leg): string {
    switch (leg.kind) {
        case 'manual':
            return leg.text;
        case 'event':
            return gameName(leg);
        case 'any':
            return [...new Set(leg.legs.map(legName))].join(' or ');
        case 'count': {
            if (isMargin(leg) && leg.side === 'exactly' && leg.line === 0) return gameName(leg);
            const teams = leg.of.length > 1 && leg.of.every(w => !w.playerId);
            return teams ? gameName(leg) : names(leg.of);
        }
        default:
            return leg.who ? names([leg.who]) : leg.kind === 'goal' ? 'No goal' : 'Neither';
    }
}

/** "1+ AST", "U 2.5 SOG", "ML", "−1.5", "P1 O 1.5", "1st goal". A stack of overs gives all its `lines`: "2+ 3+ SOG". */
export function marketLabel(leg: Leg, lines?: number[]): string {
    if (leg.label) return leg.label;
    if (leg.kind === 'manual') return '';
    if (leg.kind === 'event') return `${EVENT[leg.event]}: ${leg.yes ? 'yes' : 'no'}`;
    if (leg.kind === 'any') return [...new Set(leg.legs.map(l => marketLabel(l)))].join(' / ');
    const per = PER[leg.per ?? 'game'];
    if (leg.kind === 'race') return join(per, `First to ${leg.to}`);
    if (leg.kind === 'goal') return join(per, leg.nth === 'last' ? 'Last' : nth(leg.nth), leg.within, 'goal');

    const when = join(per, leg.until != null && `first ${leg.until} min`);
    const { side, line } = leg;
    if (isMargin(leg)) {
        if (side === 'exactly') return join(when, line === 0 ? 'Draw' : `Win by ${line}`);
        const market = line === 0 ? 'ML' : line === 0.5 ? (leg.per && leg.per !== 'game' ? '3-way ML' : 'ML') : line === -0.5 ? 'Win or draw' : signed(-line);
        return join(when, market);
    }
    // A plain goals total on the whole game needs no unit.
    const total = isTotal(leg);
    const what = total ? '' : leg.stats.map(s => STAT[s]).join(' + ');
    if (leg.minus?.length) return join(when, `more ${what} than ${names(leg.minus, true)}`, line !== 0 && `(${signed(-line)})`);
    if (side === 'odd' || side === 'even') return join(when, side === 'odd' ? 'Odd' : 'Even', what);
    if (side === 'exactly') return join(when, `Exactly ${line}`, what);
    if (side === 'under') return join(when, `U ${line}`, what);
    return total || Number.isInteger(line) ? join(when, `O ${line}`, what) : join(when, ...(lines ?? [line]).map(n => `${overTarget(n)}+`), what);
}

/** Overs on one stat stack into a single line of marks ("2+ 3+ SOG"): they share this. Null for any other market. */
export function stackOf(leg: Leg): string | null {
    const plain = leg.kind === 'count' && leg.side === 'over' && !leg.label && !leg.minus?.length && !Number.isInteger(leg.line) && !isTotal(leg);
    return plain ? marketLabel(leg, []) : null;
}

/**
 * What a leg shows as dots: how many it needs, and how many it has. 2+ points
 * needs two; a moneyline one (filled while the team leads), a -1.5 puck line
 * two; an under shows how many it allows. Null when there is nothing to show.
 */
export function dots({ leg, status, value }: GradedLeg): { need: number; have: number } | null {
    if (status === 'push' || status === 'void' || (leg.kind === 'manual' && status !== 'won' && status !== 'lost')) return null;
    const row = (need: number, have: number) => ({ need, have: status === 'won' ? need : value == null ? 0 : Math.max(0, Math.min(have, need)) });
    if (leg.kind !== 'count') return row(1, 0);
    const v = value ?? 0;
    const { side, line } = leg;
    if (side === 'odd' || side === 'even') return row(1, (v % 2 !== 0) === (side === 'odd') ? 1 : 0);
    if (leg.minus?.length) {
        if (side === 'exactly') return row(1, v === line ? 1 : 0);
        const need = Math.max(1, overTarget(line));
        return row(need, v > line ? need : Math.min(v, need - 1));
    }
    return row(side === 'over' ? overTarget(line) : Math.max(1, Math.floor(line)), v);
}

/** Further from level than this is too many places for a row. */
const MAX_REACH = 5;

/**
 * A bet on the game's result as places on the ice: one for each goal of lead,
 * the away team's to the left of 0 and the home team's to the right, as on the
 * game card. `puck` is where the score has it, held at the last place in a
 * rout, and `wins` the first and last place that cash. Null for any other bet,
 * and for one settled without a score.
 */
export function rink(g: GradedLeg): { reach: number; puck: number; wins: [number, number]; covers: boolean } | null {
    const { leg, status, value } = g;
    if (leg.kind !== 'count' || !isMargin(leg) || leg.games.length !== 1 || leg.stats.join() !== 'goals') return null;
    const { side, line } = leg;
    if (side === 'odd' || side === 'even' || status === 'push' || status === 'void' || (value == null && status !== 'pending' && status !== 'live')) return null;
    // Always as far as the first place past the line, so the end of the ice is on the right side of it.
    const reach = Math.max(2, Math.floor(Math.abs(line)) + 1);
    if (reach > MAX_REACH) return null;
    const own: [number, number] = side === 'over' ? [overTarget(line), reach] : side === 'under' ? [-reach, Math.ceil(line) - 1] : [line, line];
    const lead = Math.max(-reach, Math.min(reach, value ?? 0));
    const away = leg.of[0].tri === leg.games[0].away;
    return {
        reach,
        puck: away ? 0 - lead : lead,
        wins: away ? [0 - own[1], 0 - own[0]] : own,
        covers: value != null && lead >= own[0] && lead <= own[1],
    };
}

/** How much of each period is gone, 0 to 1; overtime adds a fourth. */
export function played(g: LiveGame): number[] {
    const length = periodLength(g.period ?? 1, otLengthOf(g.id));
    const c = readClock(g.period ?? 1, g.clock, g.intermission, length);
    const now = c.intermission ? 1 : c.seconds == null ? 0 : 1 - c.seconds / length;
    return Array.from({ length: Math.max(3, Math.min(4, c.period)) }, (_, i) => (i + 1 < c.period ? 1 : i + 1 === c.period ? now : 0));
}

const count = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * Both counts of a leg that holds one side against the other. Team against
 * team it is the score, the away team first as on the game card, of the part
 * of the game the leg is on. Players have no names here, and his own is first.
 */
export function scoreOf({ leg, value, against }: GradedLeg): { away?: string; home?: string; score: string } | null {
    if (leg.kind !== 'count' || !leg.minus?.length || value == null || against == null) return null;
    const team = (side: Who[]) => (side.length === 1 && !side[0].playerId ? side[0].tri : undefined);
    const sides = [
        { tri: team(leg.of), n: count(value + against) },
        { tri: team(leg.minus), n: count(against) },
    ];
    if (leg.games.some(g => g.home === sides[0].tri)) sides.reverse();
    const [away, home] = sides;
    return { away: away.tri, home: home.tri, score: `${away.n}–${home.n}` };
}

/** "0/1" toward an over, the count for an under, "DET 1–2 BUF" for a team bet; null when there is no count. */
export function progress(g: GradedLeg): string | null {
    const { leg, value } = g;
    if (value == null || leg.kind !== 'count') return null;
    const s = scoreOf(g);
    if (s) return join(s.away, s.score, s.home);
    return leg.side === 'over' ? `${count(value)}/${overTarget(leg.line)}` : count(value);
}

/** The crest beside a leg: its one team, or none. */
export function legTeam(leg: Leg): string | null {
    const tris = leg.kind === 'count' ? leg.of.map(w => w.tri) : leg.kind === 'any' ? leg.legs.map(legTeam) : leg.kind === 'goal' || leg.kind === 'race' ? [leg.who?.tri ?? null] : [];
    if (leg.kind === 'count' && isMargin(leg) && leg.side === 'exactly' && leg.line === 0) return null;
    return tris.length && tris.every(t => t === tris[0]) ? tris[0] : null;
}

export const legDates = (leg: Leg): string[] => (leg.kind === 'manual' ? [leg.date] : leg.games.map(g => g.date));

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
