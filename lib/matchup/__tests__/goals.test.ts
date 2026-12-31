import { describe, expect, it } from 'vitest';
import { trimGame } from '../scores-server';
import type { NhlGoal } from '../goals';
import type { LiveGame, LiveMap } from '../lifecycle';
import { openTicker, sayGoal, settleTicker, updateTicker, type TickerGame } from '../ticker';

const START = '2026-12-31T19:00:00Z';
const HOUR = 3600;
const drop = Date.parse(START) / 1000;

const goal = (tri: string, period: number, time: string, away: number, home: number, over: Partial<NhlGoal> = {}): NhlGoal => ({
    period,
    periodDescriptor: { number: period, periodType: period < 4 ? 'REG' : 'OT' },
    timeInPeriod: time,
    name: { default: 'E. Heineman' },
    assists: [{ name: { default: 'B. Schenn' } }, { name: { default: 'M. Schaefer' } }],
    teamAbbrev: tri,
    awayScore: away,
    homeScore: home,
    strength: 'ev',
    goalModifier: 'none',
    ...over,
});

interface Feed {
    id?: number;
    state?: string;
    score?: [number, number];
    period?: number;
    clock?: string;
    start?: string;
}
/** WSH @ NYI as the score feed has it. */
function game(goals: NhlGoal[] | undefined, { id = 2026020637, state = 'OFF', score, period = 3, clock = '00:00', start = START }: Feed = {}): LiveGame {
    const last = goals?.at(-1);
    const [away, home] = score ?? [last?.awayScore ?? 0, last?.homeScore ?? 0];
    return trimGame({
        id,
        gameState: state,
        startTimeUTC: start,
        periodDescriptor: { number: period, periodType: period < 4 ? 'REG' : 'OT' },
        clock: { timeRemaining: clock, inIntermission: false },
        awayTeam: { abbrev: 'WSH', score: away, sog: 20 },
        homeTeam: { abbrev: 'NYI', score: home, sog: 20 },
        goals,
    })!;
}
const goals = (...args: Parameters<typeof game>) => game(...args).goals!;

describe('goals of the score feed', () => {
    it('reads the team, score, time, scorer and assists', () => {
        expect(goals([goal('NYI', 2, '04:03', 0, 1)])).toMatchObject([{ side: 'home', away: 0, home: 1, when: 'P2 4:03', sec: 1443, who: 'E. Heineman', assists: ['Schenn', 'Schaefer'], tags: [] }]);
    });

    it('tags what is not five on five with a goalie in', () => {
        const tags = (strength: string, goalModifier = 'none') => goals([goal('WSH', 1, '1:00', 1, 0, { strength, goalModifier })])[0].tags;
        expect(tags('pp')).toEqual(['PP']);
        expect(tags('sh')).toEqual(['SH']);
        expect(tags('sh', 'empty-net')).toEqual(['SH', 'EN']);
        expect(tags('ev', 'penalty-shot')).toEqual(['PS']);
        expect(tags('ev', 'something new')).toEqual([]);
    });

    it('keeps the initial where a goal has two players of one name', () => {
        const hughes = goal('NYI', 1, '1:00', 0, 1, { name: { default: 'J. Hughes' }, assists: [{ name: { default: 'L. Hughes' } }, { name: { default: 'J. van Riemsdyk' } }] });
        expect(goals([hughes])[0]).toMatchObject({ who: 'J. Hughes', assists: ['L. Hughes', 'van Riemsdyk'] });
    });

    it('waits for the scorers before it calls a goal unassisted', () => {
        const alone = goal('WSH', 1, '04:38', 1, 0, { assists: [] });
        const at = (clock: string) => goals([alone], { state: 'LIVE', period: 1, clock })[0].pending;
        expect([at('15:22'), at('14:30'), at('14:00')]).toEqual([true, true, undefined]);
        expect(goals([goal('WSH', 1, '04:38', 1, 0)], { state: 'LIVE', period: 1, clock: '15:22' })[0].pending).toBeUndefined();
        expect(goals([alone])[0].pending).toBeUndefined();
    });

    it('names overtimes', () => {
        const when = (period: number) => goals([goal('NYI', period, '01:12', 0, 1)], { id: 2026030111 })[0].when;
        expect([when(4), when(5)]).toEqual(['OT 1:12', '2OT 1:12']);
    });

    it('counts a shootout as its decider, once the game is over', () => {
        const so = (tri: string, away: number, home: number) => goal(tri, 5, '00:00', away, home, { periodDescriptor: { number: 5, periodType: 'SO' }, assists: [] });
        const feed = [goal('NYI', 1, '1:00', 0, 1), goal('WSH', 2, '1:00', 1, 1), so('WSH', 1, 1), so('NYI', 1, 2)];
        expect(goals(feed, { state: 'LIVE', period: 5 }).map(g => g.when)).toEqual(['P1 1:00', 'P2 1:00']);
        expect(goals(feed, { state: 'FINAL', period: 5 }).slice(2)).toMatchObject([{ when: 'SO', side: 'home', home: 2, assists: [] }]);
    });

    it('has no list before the game, or when the feed gives none', () => {
        expect(game([], { state: 'FUT' }).goals).toBeUndefined();
        expect(game(undefined, { state: 'LIVE' }).goals).toBeUndefined();
        expect(goals([], { state: 'LIVE' })).toEqual([]);
    });

    it('drops an entry it cannot place', () => {
        expect(goals([goal('NYI', 1, '1:00', 0, 1, { teamAbbrev: undefined }), goal('NYI', 1, '2:00', 0, 1, { homeScore: undefined })])).toEqual([]);
    });

    it('puts a goal about when it was scored', () => {
        const [first, third] = goals([goal('NYI', 1, '05:00', 0, 1), goal('NYI', 3, '10:00', 0, 2)]);
        expect(first.at - drop).toBeGreaterThan(0.2 * HOUR);
        expect(first.at - drop).toBeLessThan(0.4 * HOUR);
        expect(third.at - drop).toBeGreaterThan(2 * HOUR);
        expect(third.at - drop).toBeLessThan(2.6 * HOUR);
        // Live, it goes by the clock: a minute of play ago, however late the game started.
        const now = Date.now() / 1000;
        const [recent] = goals([goal('NYI', 2, '10:00', 0, 1)], { state: 'LIVE', period: 2, clock: '09:00' });
        expect(now - recent.at).toBeGreaterThan(60);
        expect(now - recent.at).toBeLessThan(180);
    });
});

describe('the goal strip', () => {
    const team = (tri: string, name: string) => ({ tri, name, logoUrl: `/logos/${tri}.svg` });
    const slate = (id: number): TickerGame => ({ id: String(id), startTimeUtc: START, gameState: 'FUT', away: team('WSH', 'Capitals'), home: team('NYI', 'Islanders') });
    const A = 2026020637;
    const B = 2026020638;
    const games = [slate(A), slate(B)];
    const map = (...list: LiveGame[]): LiveMap => Object.fromEntries(list.map(g => [g.id, g]));
    const live = (list: NhlGoal[] | undefined, over: Feed = {}) => game(list, { state: 'LIVE', period: 2, clock: '01:00', ...over });
    const one = goal('NYI', 1, '04:00', 0, 1);
    const two = goal('WSH', 1, '15:00', 1, 1);
    const three = goal('WSH', 2, '18:00', 2, 1);
    const brief = (l: ReturnType<typeof openTicker>) => l.map(g => [g.id.slice(-5), g.mark ?? ''].join(' ').trim());

    it('opens newest first across games, none of it as news', () => {
        const early = game([goal('NYI', 1, '10:00', 0, 1), goal('NYI', 3, '19:00', 0, 2)], { id: A });
        const late = game([goal('WSH', 1, '02:00', 1, 0)], { id: B, start: '2026-12-31T20:00:00Z' });
        expect(brief(openTicker(games, map(early, late)))).toEqual(['7:0-2', '8:1-0', '7:0-1']);
    });

    it('marks what an update brings, several at once, in front of the rest', () => {
        const before = openTicker(games, map(live([one])));
        const after = updateTicker(before, games, map(live([one, two, three]), live([goal('NYI', 2, '18:30', 0, 1)], { id: B })));
        expect(brief(after)).toEqual(['8:0-1 new', '7:2-1 new', '7:1-1 new', '7:0-1']);
        expect(brief(settleTicker(after))).toEqual(['8:0-1', '7:2-1', '7:1-1', '7:0-1']);
        expect(brief(updateTicker([], games, map(live([one]))))).toEqual(['7:0-1 new']);
    });

    it('holds its order and says nothing when nothing changed', () => {
        const before = openTicker(games, map(live([one, two])));
        expect(brief(updateTicker(before, games, map(live([one, two], { clock: '00:10' }))))).toEqual(brief(before));
        expect(settleTicker(before)).toBe(before);
    });

    it('corrects a goal in place', () => {
        const before = openTicker(games, map(live([one, two])));
        const fixed = goal('NYI', 1, '04:06', 0, 1, { assists: [{ name: { default: 'B. Schenn' } }] });
        const after = updateTicker(before, games, map(live([fixed, two])));
        expect(brief(after)).toEqual(['7:1-1', '7:0-1 fixed']);
        expect(after[1]).toMatchObject({ when: 'P1 4:06', assists: ['Schenn'] });
    });

    it('marks a goal taken back, then drops it', () => {
        const before = openTicker(games, map(live([one, two])));
        const after = updateTicker(before, games, map(live([one])));
        expect(brief(after)).toEqual(['7:1-1 gone', '7:0-1']);
        expect(sayGoal(after[0])).toMatch(/^No goal, taken back/);
        expect(brief(settleTicker(after))).toEqual(['7:0-1']);
        // The only goal of the night stays, marked: no empty strip.
        const lone = updateTicker(openTicker(games, map(live([one]))), games, map(live([])));
        expect(brief(settleTicker(lone))).toEqual(['7:0-1 gone']);
    });

    it('brings a goal back without a fuss, but takes a later one at the same score for a new one', () => {
        const gone = updateTicker(openTicker(games, map(live([one, two]))), games, map(live([one])));
        expect(brief(updateTicker(gone, games, map(live([one, two]))))).toEqual(['7:1-1', '7:0-1']);
        const later = goal('WSH', 2, '03:00', 1, 1);
        expect(brief(updateTicker(gone, games, map(live([one, later]))))).toEqual(['7:1-1 new', '7:0-1']);
    });

    it('takes nothing back while the scoreboard still counts it', () => {
        const before = openTicker(games, map(live([one, two])));
        expect(brief(updateTicker(before, games, map(live(undefined, { score: [1, 1] }))))).toEqual(['7:1-1', '7:0-1']);
        expect(brief(updateTicker(before, games, map(live([], { score: [1, 1] }))))).toEqual(['7:1-1', '7:0-1']);
    });

    it('says a goal in words', () => {
        const [g] = openTicker(games, map(live([goal('NYI', 1, '04:00', 0, 1, { strength: 'pp' })])));
        expect(sayGoal(g)).toBe('Goal, Islanders: E. Heineman, power play, period 1 4:00. Islanders 1, Capitals 0. Assists: Schenn, Schaefer.');
        expect(sayGoal({ ...g, when: 'OT 1:12' })).toContain('power play, overtime 1:12.');
    });
});
