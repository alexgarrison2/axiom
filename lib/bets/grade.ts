import type { GradedLeg, GradedSlip, Leg, PlayerStat, Slip, Status } from './types';

type StatLine = Partial<Record<'goals' | 'assists' | 'points' | 'sog' | 'hits' | 'blockedShots' | 'saves', number>> & { playerId: number; toi?: string };

/** The parts of the NHL gamecenter boxscore the grading reads. */
export interface Boxscore {
    gameState?: string;
    startTimeUTC?: string;
    awayTeam?: { abbrev?: string; score?: number };
    homeTeam?: { abbrev?: string; score?: number };
    playerByGameStats?: Partial<Record<'awayTeam' | 'homeTeam', Partial<Record<'forwards' | 'defense' | 'goalies', StatLine[]>>>>;
}

const FIELD: Record<PlayerStat, keyof Omit<StatLine, 'playerId' | 'toi'>> = {
    assists: 'assists',
    goals: 'goals',
    points: 'points',
    shots: 'sog',
    hits: 'hits',
    blocks: 'blockedShots',
    saves: 'saves',
};

export const isFinal = (b: Boxscore | null) => b?.gameState === 'FINAL' || b?.gameState === 'OFF';
export const isLive = (b: Boxscore | null) => b?.gameState === 'LIVE' || b?.gameState === 'CRIT';

/** A count against a line. It only ever goes up, so an over can win (and an under lose) before the final. */
function count(value: number, side: 'over' | 'under', line: number, final: boolean): Status {
    if (value > line) return side === 'over' ? 'won' : 'lost';
    if (!final) return 'live';
    if (value === line) return 'push';
    return side === 'over' ? 'lost' : 'won';
}

export function gradeLeg(leg: Leg, box: Boxscore | null): GradedLeg {
    const final = isFinal(box);
    if (!box || (!final && !isLive(box))) return { leg, status: 'pending', value: null };

    if (leg.kind === 'player') {
        const sides = [box.playerByGameStats?.awayTeam, box.playerByGameStats?.homeTeam];
        const lines = sides.flatMap(t => [...(t?.forwards ?? []), ...(t?.defense ?? []), ...(t?.goalies ?? [])]);
        // The feed can lead with a live state and no player table yet.
        if (!lines.length) return { leg, status: 'live', value: null };
        const line = lines.find(l => l.playerId === leg.playerId);
        if (!line || (final && line.toi === '00:00')) return { leg, status: 'void', value: null };
        const value = line[FIELD[leg.stat]] ?? 0;
        return { leg, status: count(value, leg.side, leg.line, final), value };
    }

    const away = box.awayTeam?.score ?? 0;
    const home = box.homeTeam?.score ?? 0;
    if (leg.kind === 'total') return { leg, status: count(away + home, leg.side, leg.line, final), value: away + home };

    const margin = leg.tri === leg.home ? home - away : away - home;
    if (!final) return { leg, status: 'live', value: margin };
    const covered = margin + (leg.kind === 'spread' ? leg.line : 0);
    return { leg, status: covered > 0 ? 'won' : covered < 0 ? 'lost' : 'push', value: margin };
}

const decimal = (american: number) => 1 + (american > 0 ? american / 100 : 100 / -american);

export function gradeSlip(slip: Slip, boxes: ReadonlyMap<string, Boxscore | null>): GradedSlip {
    const legs = slip.legs.map(l => gradeLeg(l, boxes.get(l.gameId) ?? null));
    const all = (...s: Status[]) => legs.every(l => s.includes(l.status));
    const status: Status = legs.some(l => l.status === 'lost')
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
    const toWin = kept.length === legs.length ? slip.toWin : slip.stake * (kept.reduce((d, l) => d * decimal(l.leg.odds), 1) - 1);
    return { id: slip.id, stake: slip.stake, odds: slip.odds, toWin, status, legs };
}
