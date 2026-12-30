import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { lastStarts, matchupNews, pastMeetings, pickSummaries, tierRecord } = await import('../details-server');
const { goalieStartsGsax } = await import('../../../utils/team-stats/game-row');

describe('OUR PICKS record (G1-11)', () => {
    const row = (o: Record<string, unknown>) => ({
        date: '2026-10-05',
        homeTeam: 'Bruins',
        awayTeam: 'Rangers',
        predictedWinner: 'Bruins',
        isCorrect: true,
        homeWinProb: 60,
        modelVersion: 'v3',
        ...o,
    });

    it('counts versioned model picks only: no legacy rows, no coin flips, no retro rows', () => {
        const out = pickSummaries(
            [row({}), row({ modelVersion: null }), row({ homeWinProb: 50.3 }), row({ retro: true }), row({ date: '2026-04-01' })] as never,
            ['BOS'],
        );
        expect(out.BOS.pickedWin).toEqual([true]);
        expect(out.NYR).toBeUndefined();
    });
});

describe('goalie GSAx per start (G1-3)', () => {
    it('sums non-empty-net GSAx over his regular-season starts, rounded like the team page', () => {
        const g = (starter: string, xgane: number, ga: number, enga = 0, type = 2) => ({ starter, xga: xgane + 1, xgane, ga, enga, type }) as never;
        const r = goalieStartsGsax([g('Sergei Bobrovsky', 2.5, 3, 1), g('Sergei Bobrovsky', 1.004, 2), g('Other Guy', 3, 0), g('Sergei Bobrovsky', 9, 0, 0, 3)], 'Sergei Bobrovsky');
        expect(r.gs).toBe(2);
        // (2.5 - (3 - 1)) + (1.004 - 2) = -0.496 → -0.5
        expect(r.gsax).toBe(-0.5);
        expect(goalieStartsGsax([], 'Nobody')).toEqual({ starts: [], gs: 0, gsax: null });
    });
});

describe('a starter\'s last starts', () => {
    const players = new Map([
        [1, { id: 1, first: 'Ilya', last: 'Sorokin' }],
        [2, { id: 2, first: 'David', last: 'Rittich' }],
    ]);
    const line = (game: number, date: string, player: number, toi: number, o: Record<string, unknown> = {}) => ({ game, date, player, team: 'NYI', opp: 'WSH', home: false, sa: 30, ga: 2, ps: 1.236, toi, ...o });
    const started = (id: number, starter: string) => ({ id: String(id), tri: 'NYI', starter });
    const season = (goalies: unknown[], games: unknown[]) => ({ pony: { players, goalies }, games }) as never;

    it('keeps a start he was pulled from, leaves out a night in relief, and marks only the first', () => {
        const starts = lastStarts([
            season([line(1, '2026-12-01', 1, 1500), line(1, '2026-12-01', 2, 2100), line(2, '2026-12-03', 2, 3600), line(3, '2026-12-05', 1, 3540, { home: true })], [started(1, 'Ilya Sorokin'), started(2, 'David Rittich'), started(3, 'Ilya Sorokin')]),
        ]);
        expect(starts.get('ilyasorokin')).toEqual([
            ['2026-12-01', 'WSH', 0, 30, 2, 1.24, 1, 25, 1],
            ['2026-12-05', 'WSH', 1, 30, 2, 1.24, 3, 59, 0],
        ]);
        expect(starts.get('davidrittich')!.map(r => r[6])).toEqual([2]);
    });

    it('reaches into last season for five, newest last', () => {
        const games = (from: number, n: number, month: string) => Array.from({ length: n }, (_, i) => line(from + i, `${month}-${String(i + 1).padStart(2, '0')}`, 1, 3600));
        const of = (rows: ReturnType<typeof games>) => season(rows, rows.map(r => started(r.game, 'Ilya Sorokin')));
        const starts = lastStarts([of(games(1, 9, '2026-04')), of(games(100, 2, '2026-10'))]);
        expect(starts.get('ilyasorokin')!.map(r => r[6])).toEqual([7, 8, 9, 100, 101]);
        expect(lastStarts([{ pony: null, games: [] }]).size).toBe(0);
    });
});

describe('past meetings', () => {
    const box = { xgf: 3.1, xga: 2.2, sf: 31, sa: 24, ppg: 1, ppo: 3, ppga: 0, pko: 2, starter: 'Logan Thompson', oppStarter: 'Ilya Sorokin' };
    const g = (id: string, date: string, tri: string, opp: string, o: Record<string, unknown> = {}) => ({ id, date, tri, opp, home: true, result: 'RW', gf: 4, ga: 2, ...box, ...o });
    const lastYear = [g('2', '2026-01-10', 'WSH', 'NYI'), g('2', '2026-01-10', 'NYI', 'WSH', { home: false }), g('1', '2025-11-02', 'WSH', 'NYI', { home: false, result: 'SOL', gf: 2, ga: 2 }), g('3', '2026-02-01', 'WSH', 'PIT')];

    it("tells each game from the away team's side, newest first, a shootout by its final score", () => {
        expect(pastMeetings([lastYear] as never, 'WSH', 'NYI')).toEqual([
            { id: '2', date: '2026-01-10', home: true, gf: 4, ga: 2, extra: null, box },
            { id: '1', date: '2025-11-02', home: false, gf: 2, ga: 3, extra: 'SO', box },
        ]);
    });

    it('goes back only as many seasons as five meetings need', () => {
        const read: string[] = [];
        function* seasons() {
            for (const y of ['a', 'b', 'c', 'd']) {
                read.push(y);
                yield [1, 2].map(n => g(`${y}${n}`, `2020-01-0${n}`, 'WSH', 'NYI')) as never;
            }
        }
        expect(pastMeetings(seasons(), 'WSH', 'NYI').map(m => m.id)).toEqual(['a2', 'a1', 'b2', 'b1', 'c2']);
        expect(read).toEqual(['a', 'b', 'c']);
        expect(pastMeetings([lastYear] as never, 'WSH', 'SEA')).toEqual([]);
    });
});

describe('the record behind a confidence note', () => {
    const report = { seasons: { '2026-27': { all: { tiers: [{ tier: '55-60', n: 165, correct: 89 }, { tier: '65+', n: 156, correct: 112 }] } } } };

    it('is the exact one of the tier and season the note quotes, early-season suffix or not', () => {
        expect(tierRecord('55-60% favourites won 54% of 165 live picks (2026-27)', report)).toEqual({ range: '55-60', w: 89, l: 76 });
        expect(tierRecord('65+% favourites won 72% of 156 live picks (2026-27); early season: model on preseason priors', report)).toEqual({ range: '65+', w: 112, l: 44 });
    });

    it('is left out when the note or the report has none', () => {
        expect(tierRecord(null, report)).toBeNull();
        expect(tierRecord('early season: model on preseason priors', report)).toBeNull();
        expect(tierRecord('55-60% favourites won 54% of 165 live picks (2025-26)', report)).toBeNull();
        expect(tierRecord('55-60% favourites won 54% of 165 live picks (2026-27)', null)).toBeNull();
    });
});

describe('matchup news', () => {
    const item = (player: string, timestamp: string, category = 'Injury') => ({ player, news: `${player} note`, category, date: timestamp.slice(0, 10), timestamp });
    const start = '2026-10-29T23:00:00Z';

    it('keeps the newest note per player from the week before puck drop, newest first', () => {
        const out = matchupNews(
            [
                item('Owen Beck', '2026-10-27T17:00:00Z'),
                item('Owen Beck', '2026-10-25T17:00:00Z'),
                item('Sam Steel', '2026-10-28T16:00:00Z'),
                item('Ivan Demidov', '2026-09-29T22:00:00Z'),
                item('Matt Duchene', '2026-10-12T16:00:00Z'),
            ],
            start,
        );
        expect(out.map(n => `${n.player} ${n.timestamp}`)).toEqual(['Sam Steel 2026-10-28T16:00:00Z', 'Owen Beck 2026-10-27T17:00:00Z']);
    });

    it('leaves out goalie-start notes and falls back to the date without a timestamp', () => {
        const out = matchupNews(
            [
                item('Jake Oettinger', '2026-10-29T15:00:00Z', 'Goalie Start'),
                { player: 'Roope Hintz', news: 'Hintz note', category: 'Injury', date: '2026-10-24' },
                { player: 'Esa Lindell', news: 'Lindell note', category: 'Injury', date: '2026-10-20' },
            ],
            start,
        );
        expect(out.map(n => n.player)).toEqual(['Roope Hintz']);
    });
});
