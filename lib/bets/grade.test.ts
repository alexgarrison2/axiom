import { describe, expect, it } from 'vitest';
import { Facts, needsPlays, type Boxscore, type Play } from './facts';
import { dots, legName, marketLabel, played, progress } from './format';
import { gradeLeg, gradeSlip } from './grade';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import type { GameRef, Leg, Slip, Status, Who } from './types';

/* SJS (id 1) at WPG (id 2). Skaters 11, 12 and goalie 19 for SJS; 21, 22 and 29 for WPG. */
const SJS = 1;
const WPG = 2;
const game: GameRef = { gameId: '2026020624', date: '2026-12-28', away: 'SJS', home: 'WPG' };
const other: GameRef = { gameId: '2026020625', date: '2026-12-28', away: 'LAK', home: 'VAN' };
const who = (playerId: number, name: string, tri = 'SJS', g = game): Who => ({ gameId: g.gameId, tri, playerId, name });
const team = (tri: string, g = game): Who => ({ gameId: g.gameId, tri });

type Live = { state?: string; period?: number; clock?: string; intermission?: boolean; type?: string; score?: [number, number]; stats?: Record<number, Record<string, number | string>> };

function box({ state = 'LIVE', period = 1, clock = '10:00', intermission = false, type = 'REG', score = [0, 0], stats = {} }: Live = {}): Boxscore {
    const line = (playerId: number) => ({ playerId, toi: '10:00', ...stats[playerId] });
    return {
        id: 2026020624,
        gameState: state,
        periodDescriptor: { number: period, periodType: type },
        clock: { timeRemaining: clock, inIntermission: intermission },
        ...(state === 'FINAL' ? { gameOutcome: { lastPeriodType: type } } : {}),
        awayTeam: { id: SJS, abbrev: 'SJS', score: score[0] },
        homeTeam: { id: WPG, abbrev: 'WPG', score: score[1] },
        playerByGameStats: { awayTeam: { forwards: [line(11), line(12)], goalies: [line(19)] }, homeTeam: { forwards: [line(21), line(22)], goalies: [line(29)] } },
    };
}

const play = (typeDescKey: string, period: number, timeInPeriod: string, eventOwnerTeamId: number, details = {}, situationCode = '1551'): Play => ({
    typeDescKey,
    timeInPeriod,
    situationCode,
    periodDescriptor: { number: period, periodType: period === 5 ? 'SO' : period === 4 ? 'OT' : 'REG' },
    details: { eventOwnerTeamId, ...details },
});
const goal = (period: number, time: string, team: number, scorer: number, extra = {}, code?: string) =>
    play('goal', period, time, team, { scoringPlayerId: scorer, goalieInNetId: team === SJS ? 29 : 19, ...extra }, code);

const facts = (b: Boxscore, plays?: Play[]) => new Map([[game.gameId, new Facts({ box: b, plays })]]);
const status = (leg: Leg, b: Boxscore, plays?: Play[]): Status => gradeLeg(leg, facts(b, plays)).status;

const prop = (over: Partial<Leg & { kind: 'count' }> = {}): Leg & { kind: 'count' } => ({ kind: 'count', games: [game], of: [who(11, 'Macklin Celebrini')], stats: ['assists'], side: 'over', line: 0.5, odds: -139, ...over });
const margin = (tri: 'SJS' | 'WPG', line: number, over: Partial<Leg & { kind: 'count' }> = {}) => prop({ of: [team(tri)], minus: [team(tri === 'SJS' ? 'WPG' : 'SJS')], stats: ['goals'], line, ...over });
const total = (line: number, over: Partial<Leg & { kind: 'count' }> = {}) => prop({ of: [team('SJS'), team('WPG')], stats: ['goals'], line, ...over });
const FINAL = (score: [number, number], over: Live = {}) => box({ state: 'FINAL', period: 3, clock: '00:00', score, ...over });

describe('player props', () => {
    it('follows a 1+ prop from pregame to the final', () => {
        expect(gradeLeg(prop(), facts(box({ state: 'FUT' })))).toMatchObject({ status: 'pending', value: null });
        const live = gradeLeg(prop(), facts(box()));
        expect(live).toMatchObject({ status: 'live', value: 0 });
        expect(progress(live)).toBe('0/1');
        expect(status(prop(), box({ stats: { 11: { assists: 1 } } }))).toBe('won');
        expect(status(prop(), FINAL([0, 1]))).toBe('lost');
    });

    it('voids a player who never played, but not one still on the bench', () => {
        const scratched = prop({ of: [who(99, 'Scratched Man')] });
        // The player table may still be filling in the first minutes.
        expect(status(scratched, box({ period: 1 }))).toBe('live');
        expect(status(scratched, box({ period: 2 }))).toBe('void');
        expect(status(scratched, FINAL([0, 1]))).toBe('void');
        expect(status(prop(), FINAL([0, 1], { stats: { 11: { toi: '00:00' } } }))).toBe('void');
        expect(status(prop(), box({ stats: { 11: { toi: '00:00' } } }))).toBe('live');
        expect(status(prop(), { ...box(), playerByGameStats: undefined })).toBe('live');
    });

    it('settles unders and exact counts at the final, unless already beaten', () => {
        const one = { stats: { 11: { assists: 1 } } };
        const two = { stats: { 11: { assists: 2 } } };
        const under = prop({ side: 'under', line: 1 });
        expect(status(under, box(one))).toBe('live');
        expect(status(under, box(two))).toBe('lost');
        expect(status(under, FINAL([1, 0], one))).toBe('push');
        expect(status(under, FINAL([1, 0]))).toBe('won');
        const exactly = prop({ side: 'exactly', line: 1 });
        expect(status(exactly, box(one))).toBe('live');
        expect(status(exactly, box(two))).toBe('lost');
        expect(status(exactly, FINAL([1, 0], one))).toBe('won');
    });

    it('adds up stats and players, across games too', () => {
        const stats = { 11: { sog: 2, hits: 1 }, 12: { sog: 1 } };
        expect(gradeLeg(prop({ stats: ['shots', 'hits'], line: 3.5 }), facts(box({ stats }))).value).toBe(3);
        const pair = prop({ games: [game, other], of: [who(11, 'Macklin Celebrini'), who(11, 'Artemi Panarin', 'LAK', other)], stats: ['shots'], line: 2.5 });
        const later = new Facts({ box: box({ state: 'FUT' }) });
        const both = (a: Boxscore, b: Facts) => gradeLeg(pair, new Map([...facts(a), [other.gameId, b]]));
        expect(both(box({ stats }), later)).toMatchObject({ status: 'live', value: 2 });
        // One game over and short of the number: the other can still get there.
        expect(both(FINAL([0, 1], { stats }), later).status).toBe('live');
        expect(both(FINAL([0, 1], { stats }), new Facts({ box: box({ stats: { 11: { sog: 1 } } }) })).status).toBe('won');
        expect(legName(pair)).toBe('Celebrini + Panarin');
    });

    it('settles a head-to-head only when it is over', () => {
        const leg = prop({ minus: [who(21, 'Kyle Connor', 'WPG')], stats: ['shots'], line: 0 });
        const stats = { 11: { sog: 4 }, 21: { sog: 1 } };
        expect(gradeLeg(leg, facts(box({ stats })))).toMatchObject({ status: 'live', value: 3 });
        expect(status(leg, FINAL([1, 0], { stats }))).toBe('won');
        expect(status(leg, FINAL([1, 0]))).toBe('push');
        expect(marketLabel(leg)).toBe('more SOG than Kyle Connor');
    });

    it('credits power-play goals by the skaters on the ice', () => {
        const assisted = { assist1PlayerId: 11 };
        const ppp = prop({ stats: ['ppPoints'] });
        const count = (code: string, plays = [goal(1, '05:00', SJS, 12, assisted, code)]) => gradeLeg(ppp, facts(box(), plays)).value;
        expect(needsPlays(ppp)).toBe(true);
        expect(count('1541')).toBe(1);
        expect(count('1551')).toBe(0);
        expect(count('1451')).toBe(0); // shorthanded
        expect(count('0651')).toBe(0); // extra attacker, five on five
        expect(count('0641')).toBe(1); // extra attacker on a power play
        expect(count('1010')).toBe(0); // penalty shot
        expect(gradeLeg(prop({ stats: ['shGoals'], of: [team('SJS')] }), facts(box(), [goal(1, '05:00', SJS, 12, {}, '1451')])).value).toBe(1);
    });
});

describe('game and period lines', () => {
    it('grades moneylines, puck lines and margins at the final', () => {
        expect(gradeLeg(margin('WPG', 0), facts(box({ score: [0, 3] })))).toMatchObject({ status: 'live', value: 3 });
        expect(status(margin('WPG', 0), FINAL([2, 3]))).toBe('won');
        expect(status(margin('SJS', 0), FINAL([2, 3]))).toBe('lost');
        expect(status(margin('WPG', 1.5), FINAL([2, 3]))).toBe('lost');
        expect(status(margin('SJS', -1.5), FINAL([2, 3]))).toBe('won');
        expect(status(margin('WPG', 1, { side: 'exactly' }), FINAL([2, 3]))).toBe('won');
        expect(['ML', '−1.5', '+1.5'].map((_, i) => marketLabel(margin('WPG', [0, 1.5, -1.5][i])))).toEqual(['ML', '−1.5', '+1.5']);
    });

    it('stops a regulation bet at sixty minutes', () => {
        const plays = [goal(1, '05:00', SJS, 11), goal(3, '19:00', WPG, 21), goal(4, '02:00', WPG, 21)];
        const ot = box({ period: 4, clock: '04:00', type: 'OT', score: [1, 1] });
        const draw = margin('SJS', 0, { side: 'exactly', per: 'regulation' });
        expect(status(margin('WPG', 0.5, { per: 'regulation' }), ot, plays.slice(0, 2))).toBe('lost');
        expect(status(draw, ot, plays.slice(0, 2))).toBe('won');
        expect(status(margin('WPG', 0), FINAL([1, 2], { period: 4, type: 'OT' }), plays)).toBe('won');
        expect(legName(draw)).toBe('SJS @ WPG');
        expect(marketLabel(draw)).toBe('REG Draw');
    });

    it('grades each period when it ends', () => {
        const plays = [goal(1, '05:00', SJS, 11), goal(2, '05:00', WPG, 21)];
        const p1 = total(1.5, { per: 'p1' });
        expect(status(p1, box({ period: 1 }), plays.slice(0, 1))).toBe('live');
        expect(status(p1, box({ period: 1, clock: '15:00', intermission: true }), plays.slice(0, 1))).toBe('lost');
        expect(status(p1, box({ period: 2 }), plays)).toBe('lost');
        expect(status(margin('SJS', 0, { per: 'p1' }), box({ period: 2 }), plays)).toBe('won');
        expect(status(total(0.5, { per: 'p3' }), box({ period: 2 }), plays)).toBe('pending');
        expect(status(prop({ stats: ['goals'], per: 'p1' }), box({ period: 1 }), plays.slice(0, 1))).toBe('won');
        expect(marketLabel(p1)).toBe('P1 O 1.5');
    });

    it('is not fooled when the feed moves to the next period before calling the break', () => {
        const early = box({ period: 2, clock: '20:11' });
        expect(status(total(0.5, { per: 'p1' }), early, [])).toBe('lost');
        expect(status(total(0.5, { per: 'p2' }), early, [])).toBe('pending');
    });

    it('counts only the first minutes when asked', () => {
        const leg = total(0.5, { per: 'p1', until: 10 });
        expect(status(leg, box({ clock: '10:30' }), [])).toBe('live');
        expect(status(leg, box({ clock: '09:59' }), [])).toBe('lost');
        expect(status(leg, box({ clock: '08:00' }), [goal(1, '09:59', SJS, 11)])).toBe('won');
        expect(status(leg, box({ clock: '08:00' }), [goal(1, '10:00', SJS, 11)])).toBe('lost');
    });

    it('grades totals early, with the shootout winner in the game score only', () => {
        expect(status(total(5.5), box({ score: [3, 3] }))).toBe('won');
        expect(status(total(5.5, { side: 'under' }), box({ score: [3, 3] }))).toBe('lost');
        const so = FINAL([3, 2], { period: 5, type: 'SO' });
        const plays = [goal(1, '01:00', SJS, 11), goal(1, '02:00', SJS, 11), goal(2, '01:00', WPG, 21), goal(3, '01:00', WPG, 21), goal(5, '00:00', SJS, 12)];
        expect(gradeLeg(total(4.5), facts(so, plays))).toMatchObject({ status: 'won', value: 5 });
        expect(gradeLeg(total(0.5, { per: 'ot' }), facts(so, plays))).toMatchObject({ status: 'lost', value: 0 });
        expect(status(total(0, { side: 'odd' }), so)).toBe('won');
        expect(status(total(0, { side: 'odd' }), box({ score: [1, 0] }))).toBe('live');
    });
});

describe('goal order, events and the rest', () => {
    const scorer = (nth: number | 'last', w: Who | null, within?: string): Leg => ({ kind: 'goal', games: [game], nth, who: w, ...(within ? { within } : {}) });
    const plays = [goal(1, '05:00', WPG, 21), goal(1, '08:00', SJS, 11), goal(2, '01:00', SJS, 12)];

    it('finds the first, last and nth goal', () => {
        expect(status(scorer(1, who(21, 'Kyle Connor', 'WPG')), box(), [])).toBe('live');
        expect(status(scorer(1, who(21, 'Kyle Connor', 'WPG')), box(), plays)).toBe('won');
        expect(status(scorer(1, who(11, 'Macklin Celebrini')), box(), plays)).toBe('lost');
        expect(status(scorer(1, who(11, 'Macklin Celebrini'), 'SJS'), box(), plays)).toBe('won');
        expect(status(scorer(1, team('SJS')), box(), plays)).toBe('lost');
        expect(status(scorer('last', team('SJS')), box(), plays)).toBe('live');
        expect(status(scorer('last', team('SJS')), FINAL([2, 1]), plays)).toBe('won');
        expect(status(scorer(1, null), box(), plays)).toBe('lost');
        expect(status(scorer(1, null), FINAL([0, 0]), [])).toBe('won');
        expect(status(scorer(1, who(99, 'Scratched Man')), box({ period: 2 }), [])).toBe('void');
        expect([1, 2, 3, 4, 11, 'last' as const].map(n => marketLabel(scorer(n, team('SJS'))))).toEqual(['1st goal', '2nd goal', '3rd goal', '4th goal', '11th goal', 'Last goal']);
    });

    it('runs a race to a number of goals', () => {
        const race = (w: Who | null, to: number): Leg => ({ kind: 'race', games: [game], who: w, to });
        expect(status(race(team('SJS'), 2), box(), plays.slice(0, 2))).toBe('live');
        expect(status(race(team('SJS'), 2), box(), plays)).toBe('won');
        expect(status(race(team('WPG'), 2), box(), plays)).toBe('lost');
        expect(status(race(null, 3), FINAL([2, 1]), plays)).toBe('won');
    });

    it('settles a yes the moment it happens and a no at the final', () => {
        const event = (e: 'overtime' | 'shootout' | 'emptyNetGoal' | 'fight', yes: boolean): Leg => ({ kind: 'event', games: [game], event: e, yes });
        const ot = box({ period: 4, clock: '05:00', type: 'OT' });
        expect(status(event('overtime', true), box({ period: 3 }))).toBe('live');
        expect(status(event('overtime', true), ot)).toBe('won');
        expect(status(event('overtime', false), ot)).toBe('lost');
        expect(status(event('overtime', false), FINAL([2, 1]))).toBe('won');
        expect(status(event('shootout', true), FINAL([2, 1], { period: 4, type: 'OT' }))).toBe('lost');
        expect(status(event('emptyNetGoal', true), box(), [goal(3, '19:00', SJS, 11, { goalieInNetId: undefined }, '1560')])).toBe('won');
        expect(status(event('fight', true), box(), [play('penalty', 1, '03:00', SJS, { descKey: 'fighting' })])).toBe('won');
    });

    it('wins an either-or with one of them', () => {
        const either: Leg = { kind: 'any', games: [game], legs: [prop({ stats: ['goals'] }), prop({ of: [who(12, 'Will Smith')], stats: ['goals'] })] };
        expect(status(either, box())).toBe('live');
        expect(status(either, box({ stats: { 12: { goals: 1 } } }))).toBe('won');
        expect(status(either, FINAL([0, 1]))).toBe('lost');
        expect([legName(either), marketLabel(either)]).toEqual(['Macklin Celebrini or Will Smith', '1+ G']);
    });

    it('waits on what it cannot grade, and lets a hand settlement win', () => {
        const manual: Leg = { kind: 'manual', games: [], text: 'Celebrini wins the Hart', date: '2026-12-28' };
        expect(gradeLeg(manual, new Map()).status).toBe('pending');
        expect(gradeLeg({ ...manual, result: 'won' }, new Map()).status).toBe('won');
        expect(status(prop({ result: 'void' }), box({ stats: { 11: { assists: 1 } } }))).toBe('void');
    });
});

describe('what a row shows', () => {
    const show = (leg: Leg, value: number | null, status: Status = 'live') => {
        const d = dots({ leg, status, value, startsAt: null });
        return d && '●'.repeat(d.have) + '○'.repeat(d.need - d.have);
    };

    it('has a dot for each thing the leg needs', () => {
        const points = prop({ stats: ['points'], line: 1.5 });
        expect([null, 0, 1, 2, 5].map(v => show(points, v))).toEqual(['○○', '○○', '●○', '●●', '●●']);
        expect(show(points, 1, 'lost')).toBe('●○');
        expect(show(points, 1, 'void')).toBeNull();
        // A future has nothing to show until it is settled by hand.
        const future: Leg = { kind: 'manual', games: [], text: 'Oilers win the Cup', date: '2026-12-28' };
        expect([show(future, null, 'pending'), show(future, null, 'won'), show(future, null, 'lost')]).toEqual([null, '●', '○']);
        // An under shows what it allows; once it has won, it is full.
        expect([0, 2, 3].map(v => show(prop({ side: 'under', line: 2.5 }), v))).toEqual(['○○', '●●', '●●']);
        expect(show(prop({ side: 'under', line: 2.5 }), 1, 'won')).toBe('●●');
    });

    it('fills a team bet by its lead', () => {
        expect([null, -1, 0, 1, 3].map(v => show(margin('WPG', 0), v))).toEqual(['○', '○', '○', '●', '●']);
        expect([0, 1, 2].map(v => show(margin('WPG', 1.5), v))).toEqual(['○○', '●○', '●●']);
        expect([null, -2, -1, 0].map(v => show(margin('WPG', -1.5), v))).toEqual(['○', '○', '●', '●']);
        expect([0, 1].map(v => show(margin('WPG', 0, { side: 'exactly' }), v))).toEqual(['●', '○']);
    });

    it('gives a team bet the score, away team first, of the part of the game it is on', () => {
        const plays = [goal(1, '05:00', SJS, 11), goal(1, '09:00', WPG, 21), goal(2, '03:00', WPG, 22)];
        const stats = { 11: { sog: 4 }, 21: { sog: 1 } };
        const says = (leg: Leg) => progress(gradeLeg(leg, facts(box({ period: 2, score: [1, 2], stats }), plays)));
        expect([margin('WPG', 0), margin('SJS', -1.5), margin('WPG', 0, { per: 'p2' }), margin('WPG', 0, { per: 'p3' })].map(says)).toEqual(['SJS 1–2 WPG', 'SJS 1–2 WPG', 'SJS 0–1 WPG', null]);
        // Two players have no home and away: his own count is first.
        const [shark, jet] = [who(11, 'Macklin Celebrini'), who(21, 'Kyle Connor', 'WPG')];
        expect([[shark, jet], [jet, shark]].map(([a, b]) => says(prop({ of: [a], minus: [b], stats: ['shots'], line: 0 })))).toEqual(['4–1', '1–4']);
    });

    it('fills the game line period by period', () => {
        const at = (period: number, clock: string, intermission = false): LiveGame => ({ id: game.gameId, state: 'LIVE', period, periodType: 'REG', clock, intermission, lastPeriodType: null, away: { score: 0, sog: 0 }, home: { score: 0, sog: 0 } });
        expect(played(at(1, '15:00'))).toEqual([0.25, 0, 0]);
        expect(played(at(2, '14:30', true))).toEqual([1, 1, 0]);
        // The break's countdown under the next period's number: that period has not begun.
        expect(played(at(2, '20:11'))).toEqual([1, 0, 0]);
        expect(played(at(4, '02:30'))).toEqual([1, 1, 1, 0.5]);
        expect(played(at(5, '00:00'))).toHaveLength(4);
    });
});

describe('gradeSlip', () => {
    const a = prop({ odds: 100 });
    const b = prop({ of: [who(12, 'Will Smith')], odds: -200 });
    const slip: Slip = { id: 't', placedAt: '', stake: 10, odds: 200, toWin: 20, legs: [a, b] };
    const helped = { assists: 1 };
    const absent = { toi: '00:00' };
    const grade = (b: Boxscore, s = slip) => gradeSlip(s, facts(b));

    it('needs every leg, and one loss ends it', () => {
        expect(grade(box({ state: 'FUT' })).status).toBe('pending');
        expect(grade(box({ stats: { 11: helped } })).status).toBe('live');
        expect(grade(box({ stats: { 11: helped, 12: helped } }))).toMatchObject({ status: 'won', toWin: 20 });
        expect(grade(FINAL([1, 0], { stats: { 11: helped } })).status).toBe('lost');
    });

    it('re-prices a slip with a dropped leg, and refunds one with nothing left', () => {
        const out = FINAL([1, 0], { stats: { 11: absent, 12: helped } });
        expect(grade(out)).toMatchObject({ status: 'won', toWin: 5 });
        expect(grade(FINAL([1, 0], { stats: { 11: absent, 12: absent } }))).toMatchObject({ status: 'push', toWin: 0 });
        // A props builder shows no leg prices, so what is left cannot be priced.
        expect(grade(out, { ...slip, legs: slip.legs.map(l => ({ ...l, odds: undefined })) })).toMatchObject({ status: 'won', toWin: null });
    });

    it('refunds a special when one of its players sits out', () => {
        expect(grade(FINAL([1, 0], { stats: { 11: absent } }), { ...slip, allAction: true })).toMatchObject({ status: 'push', toWin: 0 });
    });
});
