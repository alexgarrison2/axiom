import { describe, expect, it } from 'vitest';
import type { LiveGame, LiveMap } from '@/lib/matchup/lifecycle';
import { decimal } from './format';
import { cardGames, chance, entries, legsByGame, likeliest } from './order';
import type { GradedLeg, GradedSlip, Leg, Stat } from './types';

const game = { gameId: '2026029001', date: '2026-12-28', away: 'DAL', home: 'COL' };
const late = { gameId: '2026029003', date: '2026-12-28', away: 'SEA', home: 'CGY' };

/** "Jason Robertson" 2+ shots: over 1.5. */
const over = (name: string, n: number, stat: Stat = 'shots', at: Partial<GradedLeg> & { in?: typeof game; odds?: number } = {}): GradedLeg => {
    const ref = at.in ?? game;
    const leg: Leg = { kind: 'count', games: [ref], of: [{ gameId: ref.gameId, tri: ref.away, playerId: name.length, name }], stats: [stat], side: 'over', line: n - 0.5, odds: at.odds };
    return { leg, status: at.status ?? 'pending', value: at.value ?? null, startsAt: at.startsAt ?? '2026-12-29T00:00:00Z' };
};
const winner = (tri: string, at: Partial<GradedLeg> & { odds?: number } = {}): GradedLeg => {
    const [us, them] = [tri, tri === 'DAL' ? 'COL' : 'DAL'].map(t => ({ gameId: game.gameId, tri: t }));
    return { leg: { kind: 'count', games: [game], of: [us], minus: [them], stats: ['goals'], side: 'over', line: 0, odds: at.odds }, status: at.status ?? 'pending', value: at.value ?? null, startsAt: '2026-12-29T00:00:00Z' };
};
const slip = (id: string, odds: number, legs: GradedLeg[], over: Partial<GradedSlip> = {}): GradedSlip => ({ id, stake: 1, odds, toWin: decimal(odds) - 1, status: 'pending', legs, ...over });
const placed = (...slips: GradedSlip[]) => slips.flatMap(s => s.legs.map(g => ({ g, slip: s, was: s })));
const at = (period: number, clock: string): LiveMap => {
    const g: LiveGame = { id: game.gameId, state: 'LIVE', period, periodType: 'REG', clock, intermission: false, lastPeriodType: null, away: { score: 0, sog: 0 }, home: { score: 0, sog: 0 } };
    return { [game.gameId]: g };
};

describe('cardGames', () => {
    const ids = (leg: Leg) => cardGames(leg).map(g => g.gameId);
    const teams = (...games: (typeof game)[]): Leg => ({ kind: 'count', games, of: games.map(g => ({ gameId: g.gameId, tri: g.away })), stats: ['goals'], side: 'over', line: 50.5 });

    it('keeps a total over several games off their cards', () => {
        expect(ids(teams(game, late))).toEqual([]);
        expect(ids(teams(game))).toEqual([game.gameId]);
    });

    it('shows two players added up on both their games', () => {
        const [a, b] = [over('Jason Robertson', 2).leg, over('Matty Beniers', 2, 'shots', { in: late }).leg] as (Leg & { kind: 'count' })[];
        expect(ids({ ...a, games: [game, late], of: [...a.of, ...b.of] })).toEqual([game.gameId, late.gameId]);
    });
});

describe('entries', () => {
    const show = (list: ReturnType<typeof entries>) => list.map(e => [e.name, ...e.picks.map(p => p.label)].join(' | '));

    it('gathers a player from every slip, one line per stat, the heaviest first', () => {
        const list = entries(
            placed(
                slip('assists', 700, [over('Miro Heiskanen', 1, 'assists')]),
                slip('big', 2500, [over('Jason Robertson', 3), over('Jason Robertson', 2, 'points')]),
                slip('fours', 1900, [over('Mikko Rantanen', 4)]),
                slip('twos', 250, [over('Mikko Rantanen', 2), over('Jason Robertson', 2), over('Wyatt Johnston', 2)]),
                slip('threes', 1100, [over('Mikko Rantanen', 3), over('Jason Robertson', 3), over('Wyatt Johnston', 3)]),
                slip('winner', 120, [winner('DAL')]),
            ),
        );
        // The team's own bet, then three slips (Robertson's pay more), two, one.
        expect(show(list)).toEqual(['DAL | ML', 'Jason Robertson | 2+ 3+ SOG | 2+ PTS', 'Mikko Rantanen | 2+ 3+ 4+ SOG', 'Wyatt Johnston | 2+ 3+ SOG', 'Miro Heiskanen | 1+ AST']);
        // 3+ shots is on two slips and is one mark.
        expect(list[1].picks[0].legs.map(l => (l.leg as { line: number }).line)).toEqual([1.5, 2.5]);
        expect(list[1].slips.map(s => s.id)).toEqual(['big', 'twos', 'threes']);
    });

    const night = (status: 'live' | 'lost') =>
        placed(
            slip('a', 5000, [winner('DAL'), over('Jason Robertson', 3), over('Jason Robertson', 1, 'goals')], { status }),
            slip('b', 900, [over('Jason Robertson', 2, 'points')], { status: 'live' }),
            slip('c', 200, [over('Wyatt Johnston', 2), over('Jason Robertson', 2)], { status }),
            slip('d', 200, [over('Wyatt Johnston', 3)], { status: 'live' }),
            slip('e', 5000, [over('Miro Heiskanen', 1, 'assists')], { status }),
            slip('f', 100, [over('Mikko Rantanen', 1, 'goals')], { status: 'live' }),
        );
    const opened = ['DAL | ML', 'Jason Robertson | 2+ 3+ SOG | 1+ G | 2+ PTS', 'Wyatt Johnston | 2+ 3+ SOG', 'Miro Heiskanen | 1+ AST', 'Mikko Rantanen | 1+ G'];
    const dead = (list: ReturnType<typeof entries>) => list.map(e => e.picks.map(p => p.dead));

    it('puts last only what no other slip needs', () => {
        expect(show(entries(night('live')))).toEqual(opened);
        const after = entries(night('lost'));
        expect(show(after)).toEqual(['Jason Robertson | 2+ PTS | 2+ 3+ SOG | 1+ G', 'Wyatt Johnston | 2+ 3+ SOG', 'Mikko Rantanen | 1+ G', 'DAL | ML', 'Miro Heiskanen | 1+ AST']);
        expect(dead(after)).toEqual([[false, true, true], [false], [false], [true], [true]]);
    });

    it('holds the order it opened with as slips lose, and mutes them where they are', () => {
        const before = night('live');
        const held = entries(night('lost').map((p, i) => ({ ...p, was: before[i].slip })));
        expect(show(held)).toEqual(opened);
        expect(dead(held)).toEqual([[true], [true, true, false], [false], [true], [false]]);
    });

    it('stacks only plain overs on the same stat and period', () => {
        const his = (leg: Partial<Leg & { kind: 'count' }>): GradedLeg => {
            const g = over('Jason Robertson', 2);
            return { ...g, leg: { ...g.leg, ...leg } as Leg };
        };
        const list = entries(placed(slip('a', 100, [his({}), his({ line: 0.5, per: 'p1' }), his({ line: 4.5, side: 'under' }), his({ line: 2.5, stats: ['shots', 'hits'] }), his({ line: 3, side: 'over' }), his({ line: 1.5, per: 'p1' })])));
        expect(show(list)).toEqual(['Jason Robertson | 2+ SOG | P1 1+ 2+ SOG | U 4.5 SOG | 3+ SOG + HIT | O 3 SOG']);
    });
});

it('lists a slip as it plays out: by puck drop, each game together', () => {
    const soon = { in: { ...game, gameId: '2026029002', away: 'NSH', home: 'CHI' } };
    const legs = [over('Jordan Eberle', 2, 'shots', { in: late, startsAt: '2026-12-29T02:30:00Z' }), over('Jason Robertson', 3), over('Roman Josi', 1, 'points', soon), over('Jason Robertson', 2, 'points')];
    expect(legsByGame(legs).map(g => g.map(l => (l.leg as { of: { name: string }[] }).of[0].name))).toEqual([['Jason Robertson', 'Jason Robertson'], ['Roman Josi'], ['Jordan Eberle']]);
});

describe('likeliest', () => {
    const ids = (slips: GradedSlip[], games: LiveMap = {}) => likeliest(slips, games).map(s => s.id);
    const shots = (value: number, n = 3, odds = 100) => slip(`${value} of ${n}`, odds, [over('Jason Robertson', n, 'shots', { status: 'live', value })], { status: 'live' });

    it('goes by the price before puck drop', () => {
        const one = over('Jason Robertson', 2);
        const slips = [slip('+2500', 2500, [one, one, one, one, one]), slip('-120', -120, [winner('DAL', { odds: -120 })]), slip('+250', 250, [one, one, one, one]), slip('+110', 110, [one])];
        expect(ids(slips)).toEqual(['-120', '+110', '+250', '+2500']);
        for (const s of slips) expect(chance(s, {})).toBeCloseTo(1 / decimal(s.odds), 5);
    });

    it('moves a slip up as things happen, and down as time runs out', () => {
        expect(ids([shots(0), shots(2), shots(1)], at(2, '10:00'))).toEqual(['2 of 3', '1 of 3', '0 of 3']);
        // Even money on one shot is an average of 0.69; at half time half of it is left.
        expect(chance(shots(0, 1), at(1, '20:00'))).toBeCloseTo(0.5, 3);
        expect(chance(shots(0, 1), at(2, '10:00'))).toBeCloseTo(0.293, 3);
        // Two of three early beats two of three with a minute to go.
        expect(chance(shots(2), at(1, '10:00'))).toBeGreaterThan(chance(shots(2), at(3, '01:00')) * 5);
        // The same even-money slip with a leg already in.
        const won = slip('one in', 300, [over('Mikko Rantanen', 1, 'goals', { status: 'won', value: 1 }), over('Wyatt Johnston', 1, 'goals')], { status: 'live' });
        const none = slip('none in', 300, [over('Mikko Rantanen', 1, 'goals'), over('Wyatt Johnston', 1, 'goals')], { status: 'live' });
        expect(ids([none, won])).toEqual(['one in', 'none in']);
    });

    it('trusts a lead, and an under, more as the clock runs', () => {
        const up = (value: number) => slip(`up ${value}`, 100, [winner('DAL', { odds: 100, status: 'live', value })], { status: 'live' });
        expect(chance(up(0), at(3, '05:00'))).toBeCloseTo(0.5, 5);
        const [early, end] = [at(1, '10:00'), at(3, '05:00')].map(clock => chance(up(1), clock));
        expect(early).toBeGreaterThan(0.6);
        expect(end).toBeGreaterThan(0.85);
        expect(end).toBeGreaterThan(early);
        const under = slip('under', 100, [over('Jason Robertson', 3, 'shots', { status: 'live', value: 2 })].map(g => ({ ...g, leg: { ...g.leg, side: 'under' } as Leg })), { status: 'live' });
        expect(chance(under, at(3, '01:00'))).toBeGreaterThan(chance(under, at(1, '10:00')));
    });

    it('keeps what is on now above what has not started, then won, lost and refunded', () => {
        const one = [over('Jason Robertson', 2)];
        const slips = (['push', 'lost', 'won', 'pending', 'live'] as const).map(status => slip(status, status === 'live' ? 9000 : -200, one, { status }));
        expect(ids(slips)).toEqual(['live', 'pending', 'won', 'lost', 'push']);
    });
});
