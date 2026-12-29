import type { Facts } from './facts';
import { decimal } from './format';
import type { GradedLeg, GradedSlip, Leg, Slip, Status } from './types';

export type FactsByGame = ReadonlyMap<string, Facts>;
type Outcome = Pick<GradedLeg, 'status' | 'value' | 'against'>;

const PENDING: Outcome = { status: 'pending', value: null };
const LIVE: Outcome = { status: 'live', value: null };
const settled = (win: boolean): Outcome => ({ status: win ? 'won' : 'lost', value: null });
/** True once `yes` happens; false only when it no longer can. */
const occurs = (happened: boolean, over: boolean, bettedYes: boolean): Outcome => (happened ? settled(bettedYes) : over ? settled(!bettedYes) : LIVE);

function gradeCount(leg: Leg & { kind: 'count' }, games: FactsByGame): Outcome {
    const whos = [...leg.of, ...(leg.minus ?? [])];
    const facts = [...new Set(whos.map(w => w.gameId))].map(id => games.get(id));
    if (facts.some(f => !f)) return PENDING;
    if (whos.some(w => games.get(w.gameId)?.didNotPlay(w))) return { status: 'void', value: null };
    const windows = facts.map(f => f!.window(leg.per, leg.until));
    if (!windows.some(w => w.begun)) return PENDING;
    if (whos.some(w => w.playerId) && facts.some(f => f!.started && !f!.hasPlayers)) return LIVE;

    const sum = (list: typeof whos) =>
        list.reduce((t, w) => t + (games.get(w.gameId)!.started ? leg.stats.reduce((s, stat) => s + games.get(w.gameId)!.count(w, stat, leg.per, leg.until), 0) : 0), 0);
    const against = leg.minus?.length ? sum(leg.minus) : undefined;
    const value = sum(leg.of) - (against ?? 0);
    const over = windows.every(w => w.over);
    // A count that only goes up can settle before the end; a margin or plus-minus cannot.
    const sure = over || (!leg.minus?.length && !leg.stats.includes('plusMinus'));
    const at = (status: Status): Outcome => ({ status, value, against });
    if (leg.side === 'odd' || leg.side === 'even') return at(!over ? 'live' : (value % 2 !== 0) === (leg.side === 'odd') ? 'won' : 'lost');
    if (value > leg.line && sure) return at(leg.side === 'over' ? 'won' : 'lost');
    if (!over) return at('live');
    if (value === leg.line) return at(leg.side === 'exactly' ? 'won' : 'push');
    return at(leg.side === 'under' ? 'won' : 'lost');
}

function outcome(leg: Leg, games: FactsByGame): Outcome {
    if (leg.result) return { status: leg.result, value: null };
    if (leg.kind === 'manual') return PENDING;
    if (leg.kind === 'count') return gradeCount(leg, games);
    if (leg.kind === 'any') {
        const all = leg.legs.map(l => outcome(l, games).status);
        if (all.includes('won')) return settled(true);
        if (all.every(s => s === 'pending')) return PENDING;
        if (all.some(s => s === 'pending' || s === 'live')) return LIVE;
        return all.includes('lost') ? settled(false) : { status: 'void', value: null };
    }

    const f = games.get(leg.games[0]?.gameId);
    if (!f) return PENDING;
    if (leg.kind === 'event') {
        if (!f.started) return PENDING;
        const happened = { overtime: f.period >= 4, shootout: f.shootout, emptyNetGoal: f.goals().some(g => g.emptyNet), fight: f.fight }[leg.event];
        return occurs(happened, f.final, leg.yes);
    }

    const { who } = leg;
    if (who && f.didNotPlay(who)) return { status: 'void', value: null };
    const { begun, over } = f.window(leg.per);
    if (!begun) return PENDING;
    const goals = f.goals(leg.per);
    if (leg.kind === 'race') {
        const tally = new Map<string | undefined, number>();
        for (const g of goals) {
            const n = (tally.get(g.tri) ?? 0) + 1;
            tally.set(g.tri, n);
            if (n >= leg.to) return settled(g.tri === who?.tri);
        }
        return over ? settled(who === null) : LIVE;
    }
    const pool = leg.within ? goals.filter(g => g.tri === leg.within) : goals;
    if (leg.nth === 'last' && !over) return who === null && pool.length ? settled(false) : LIVE;
    const goal = leg.nth === 'last' ? pool.at(-1) : pool[leg.nth - 1];
    if (!goal) return over ? settled(who === null) : LIVE;
    return settled(who !== null && (who.playerId ? goal.scorer === who.playerId : goal.tri === who.tri));
}

export function gradeLeg(leg: Leg, games: FactsByGame): GradedLeg {
    const starts = leg.games.flatMap(g => games.get(g.gameId)?.feed.box.startTimeUTC ?? []);
    return { leg, ...outcome(leg, games), startsAt: starts.sort()[0] ?? null };
}

export function gradeSlip(slip: Slip, games: FactsByGame): GradedSlip {
    const legs = slip.legs.map(l => gradeLeg(l, games));
    const all = (...s: Status[]) => legs.every(l => s.includes(l.status));
    const status: Status =
        slip.allAction && legs.some(l => l.status === 'void')
            ? 'push'
            : legs.some(l => l.status === 'lost')
              ? 'lost'
              : all('push', 'void')
                ? 'push'
                : all('won', 'push', 'void')
                  ? 'won'
                  : all('pending')
                    ? 'pending'
                    : 'live';
    // A dropped leg leaves the slip at the price of the legs that still count.
    const kept = legs.filter(l => l.status !== 'push' && l.status !== 'void');
    const priced = kept.every(l => l.leg.odds != null);
    const toWin =
        status === 'push' ? 0 : kept.length === legs.length ? slip.toWin : priced ? slip.stake * (kept.reduce((d, l) => d * decimal(l.leg.odds!), 1) - 1) : null;
    return { id: slip.id, stake: slip.stake, odds: slip.odds, toWin, status, legs };
}
