/**
 * What goes first among the owner's bets.
 *
 * On a game card, everything on one player is one entry, whatever slips it is
 * on, and the player the most slips ride on comes first. Among slips, the one
 * likeliest to cash does. The server puts them in order (`likeliest`) and the
 * page keeps the order it opened with (hooks/useBets.ts), so nothing trades
 * places while it is being read.
 */
import type { LiveMap } from '@/lib/matchup/lifecycle';
import { decimal, legName, legTeam, marketLabel, overTarget, played, stackOf } from './format';
import type { GameRef, GradedLeg, GradedSlip, Leg, Status } from './types';

/** A leg and the slip it is on: as that slip stands, and as it stood when the order was set, which is all the order goes by. */
export interface Placed {
    g: GradedLeg;
    slip: GradedSlip;
    was: GradedSlip;
}

/** One line of an entry: a market, or one stat at every mark bet on (2+ 3+ SOG), lowest first. */
export interface Pick {
    label: string;
    legs: GradedLeg[];
    /** Every slip it is on has lost, so it no longer matters. */
    dead: boolean;
}

/** Everything on one player, one team or the game itself. */
export interface Entry {
    key: string;
    name: string;
    /** Its one team, or null. */
    tri: string | null;
    picks: Pick[];
    slips: GradedSlip[];
}

export const isOpen = ({ status }: { status: Status }) => status === 'live' || status === 'pending';

/** Groups in the order they first appear. */
function groupBy<T>(list: readonly T[], key: (t: T) => string): T[][] {
    const groups = new Map<string, T[]>();
    for (const t of list) groups.set(key(t), [...(groups.get(key(t)) ?? []), t]);
    return [...groups.values()];
}

/* ── One game, by player ──────────────────────────────────────────────── */

export const entryKey = (leg: Leg) => `${legTeam(leg) ?? ''} ${legName(leg)}`;

const onPlayer = (leg: Leg): boolean =>
    leg.kind === 'count' ? leg.of.some(w => w.playerId) : leg.kind === 'any' ? leg.legs.some(onPlayer) : (leg.kind === 'goal' || leg.kind === 'race') && !!leg.who?.playerId;

/** The teams' total over several games: "51+ away goals". */
export const isDayTotal = (leg: Leg): boolean => leg.kind === 'count' && leg.games.length > 1 && !onPlayer(leg);

/** The games whose cards show a leg. A day total is about no one of them, so only its slip has it. */
export const cardGames = (leg: Leg): GameRef[] => (isDayTotal(leg) ? [] : leg.games);

const unique = (slips: GradedSlip[]) => [...new Set(slips)];
const allLost = (slips: GradedSlip[]) => slips.every(s => s.status === 'lost');

/** What is dead last. Then the team's and the game's own bets, then the one on the most slips, then the most money. */
function heavier(a: Placed[], b: Placed[]): number {
    const [x, y] = [a, b].map(list => unique(list.map(p => p.was)));
    const [mine, theirs] = [a, b].map(list => Number(onPlayer(list[0].g.leg)));
    const money = (slips: GradedSlip[]) => slips.reduce((t, s) => t + (s.toWin ?? 0), 0);
    return Number(allLost(x)) - Number(allLost(y)) || mine - theirs || y.length - x.length || money(y) - money(x);
}

/** The bets on one game, player by player. */
export function entries(placed: Placed[]): Entry[] {
    return groupBy(placed, p => entryKey(p.g.leg))
        .sort(heavier)
        .map(list => {
            const { leg } = list[0].g;
            return { key: entryKey(leg), name: legName(leg), tri: legTeam(leg), picks: picks(list), slips: unique(list.map(p => p.slip)) };
        });
}

function picks(placed: Placed[]): Pick[] {
    const line = ({ leg }: GradedLeg) => (leg.kind === 'count' ? leg.line : 0);
    return groupBy(placed, p => stackOf(p.g.leg) ?? marketLabel(p.g.leg))
        .sort(heavier)
        .map(list => {
            // The same pick on two slips is one leg here.
            const legs = groupBy(list, p => marketLabel(p.g.leg))
                .map(([p]) => p.g)
                .sort((a, b) => line(a) - line(b));
            return { label: marketLabel(legs[0].leg, legs.map(line)), legs, dead: allLost(list.map(p => p.slip)) };
        });
}

/** A slip's legs as they play out: by puck drop, each game's together. */
export function legsByGame(legs: GradedLeg[]): GradedLeg[][] {
    const soonest = [...legs].sort((a, b) => (a.startsAt ?? '~').localeCompare(b.startsAt ?? '~'));
    return groupBy(soonest, l => l.leg.games.map(g => g.gameId).join());
}

/* ── Slips, likeliest to cash first ───────────────────────────────────── */

/** Chance that a count averaging `mean` gets to `n` (Poisson). */
function reaches(n: number, mean: number): number {
    let exactly = Math.exp(-mean);
    let below = 0;
    for (let k = 0; k < n; k++) {
        below += exactly;
        exactly *= mean / (k + 1);
    }
    return 1 - below;
}

/** The average at which a count gets to `n` this often. */
function meanFor(n: number, chance: number): number {
    let [low, high] = [0, 2 * n + 20];
    for (let i = 0; i < 30; i++) {
        const mid = (low + high) / 2;
        if (reaches(n, mid) < chance) low = mid;
        else high = mid;
    }
    return low;
}

/** How far a final goal margin strays from the expected one. */
const MARGIN_SPREAD = 2.5;
/** The normal curve, near enough, and back. */
const curve = (z: number) => 1 / (1 + Math.exp(-1.7 * z));
const uncurve = (p: number) => Math.log(p / (1 - p)) / 1.7;

/** The share of a leg's time still to play. Never quite none while it is open: there is overtime, and the feed runs late. */
function timeLeft(leg: Leg & { kind: 'count' }, games: LiveMap): number {
    const periods = { p1: [0], p2: [1], p3: [2], ot: [3], regulation: [0, 1, 2], game: [0, 1, 2] }[leg.per ?? 'game'];
    const left = leg.games.flatMap(({ gameId }) => {
        const gone = games[gameId] ? played(games[gameId]) : [];
        return periods.map(i => 1 - (gone[i] ?? 0));
    });
    return Math.max(0.02, left.reduce((a, b) => a + b, 0) / left.length);
}

/** `start` is the chance its price gave it; a count is moved on by what it has and the time it has left. */
function legChance({ leg, status, value }: GradedLeg, start: number, games: LiveMap): number {
    if (status === 'lost') return 0;
    if (!isOpen({ status })) return 1;
    if (leg.kind !== 'count' || value == null || (leg.side !== 'over' && leg.side !== 'under')) return start;
    const left = timeLeft(leg, games);
    const over = leg.side === 'over' ? start : 1 - start;
    const n = overTarget(leg.line);
    const now = leg.minus?.length
        ? curve((value - leg.line + (leg.line + MARGIN_SPREAD * uncurve(over)) * left) / (MARGIN_SPREAD * Math.sqrt(left)))
        : reaches(n - value, meanFor(n, over) * left);
    return leg.side === 'over' ? now : 1 - now;
}

/** Roughly how likely a slip still is to cash. Good for putting slips in order, not for showing. */
export function chance(slip: GradedSlip, games: LiveMap): number {
    const implied = (odds: number) => 1 / decimal(odds);
    const priced = slip.legs.flatMap(l => (l.leg.odds == null ? [] : implied(l.leg.odds)));
    // Legs with no price of their own split what the slip's price leaves them.
    const rest = Math.min(0.95, implied(slip.odds) / priced.reduce((a, b) => a * b, 1)) ** (1 / Math.max(1, slip.legs.length - priced.length));
    return slip.legs.reduce((p, l) => p * legChance(l, l.leg.odds == null ? rest : implied(l.leg.odds), games), 1);
}

const STAGE: Record<Status, number> = { live: 0, pending: 1, won: 2, lost: 3, push: 4, void: 4 };

/** Slips in play first, the likeliest to cash on top, then those still to start, won, lost and refunded. */
export function likeliest(slips: GradedSlip[], games: LiveMap): GradedSlip[] {
    const chances = new Map(slips.map(s => [s, chance(s, games)]));
    return [...slips].sort((a, b) => STAGE[a.status] - STAGE[b.status] || chances.get(b)! - chances.get(a)!);
}
