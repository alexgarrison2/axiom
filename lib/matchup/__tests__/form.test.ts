import { describe, expect, it } from 'vitest';
import { buildEntries, entriesLike, fmtRank, fmtRecord, leagueRank, meetingsOf, recentGames, recordOf, resultOf, startedBy, streakOf, type FormEntry } from '../form';
import type { MatchupGame } from '../matchup-stats';
import { SEASON_ID } from '../../season';

const g = (id: string, date: string, result: string, starter = '', season = SEASON_ID): MatchupGame =>
    ({ row: { id, date, result, starter, season, type: 2 }, xgf5: 0, xga5: 0, toi5: 0, rest: 3 }) as unknown as MatchupGame;

describe('form', () => {
    const games = [g('1', '2026-10-01', 'RW', 'Knight'), g('2', '2026-10-03', 'OTL'), g('3', '2026-10-05', 'RL'), g('4', '2026-10-07', 'SOW'), g('5', '2026-10-09', 'RW')];

    it('takes games before tonight, newest first, never tonight itself', () => {
        const r = recentGames(games, '5', '2026-10-09', 3);
        expect(r.map(x => x.row.id)).toEqual(['4', '3', '2']);
        expect(recentGames(games, 'x', '2026-10-05').map(x => x.row.id)).toEqual(['2', '1']);
    });

    it('never reaches back into last season', () => {
        const mixed = [...games, g('0', '2026-04-10', 'RW', '', '20252026')];
        expect(recentGames(mixed, 'x', '2026-10-20').map(x => x.row.id)).not.toContain('0');
    });

    it('maps result codes and counts a record', () => {
        expect(resultOf('SOW')).toEqual({ outcome: 'W', extra: 'SO' });
        expect(resultOf('OTL').outcome).toBe('OTL');
        expect(fmtRecord(recordOf(games))).toBe('3-1-1');
    });

    it('finds the current streak', () => {
        expect(streakOf([games[4], games[3], games[2]])).toEqual({ outcome: 'W', n: 2 });
        expect(streakOf([])).toBeNull();
    });

    it('matches the projected starter by name', () => {
        expect(startedBy(games[0], 'Knight')).toBe(true);
        expect(startedBy(games[1], 'Knight')).toBe(false);
        expect(startedBy(games[0], null)).toBe(false);
    });

    it("adds a game the log has not caught up with from the slate's recent list, and never doubles one it has", () => {
        const log = [g('1', '2026-10-01', 'RW')];
        const recent = [
            { date: '10/02', gameDate: '2026-10-02', gameId: 2, opponent: 'NSH', isHome: false, score: '2-3', result: 'O' },
            { date: '10/01', gameDate: '2026-10-01', gameId: 1, opponent: 'ZZZ', isHome: true, score: '4-1', result: 'W' },
        ];
        const e = buildEntries(log, recent, 'x', '2026-10-03', 5);
        expect(e.map(x => x.key)).toEqual(['2', '1']);
        expect(e[0]).toMatchObject({ outcome: 'OTL', extra: 'OT', gf: 2, ga: 3, game: null });
        expect(e[1].game).not.toBeNull();
        expect(buildEntries([], [], 'x', '2026-10-03', 5)).toEqual([]);
    });

    describe("the log under the tape's numbers", () => {
        const e = (key: string, date: string, o: Partial<FormEntry> = {}): FormEntry => ({ key, date, opp: 'NYI', home: true, outcome: 'W', extra: null, gf: 3, ga: 1, starter: 'Logan Thompson', game: null, ...o });
        const like = { location: 'all', rest: 'all', starter: null } as const;
        const log = [e('4', '2026-10-09'), e('3', '2026-10-08', { home: false, starter: 'Charlie Lindgren' }), e('2', '2026-10-05', { home: false }), e('1', '2026-10-01', { opp: 'PIT' })];

        it('keeps the games the filters count, a game too new for the numbers by the rest since the one before', () => {
            const keys = (f: Partial<Parameters<typeof entriesLike>[1]>) => entriesLike(log, { ...like, ...f }).map(x => x.key);
            expect(keys({})).toEqual(['4', '3', '2', '1']);
            expect(keys({ location: 'road' })).toEqual(['3', '2']);
            expect(keys({ rest: 0 })).toEqual(['4']);
            expect(keys({ rest: 2 })).toEqual(['3']);
            expect(keys({ location: 'road', starter: 'L. Thompson' })).toEqual(['2']);
            // The window is settled before the starter: his starts among the last five, not his last five.
            const eight = Array.from({ length: 8 }, (_, i) => e(String(8 - i), `2026-10-${String(28 - 2 * i).padStart(2, '0')}`, i % 2 ? {} : { starter: 'Charlie Lindgren' }));
            expect(entriesLike(eight, { ...like, last: 5, starter: 'L. Thompson' }).map(x => x.key)).toEqual(['7', '5']);
            // A logged game has its rest already, last season's final game included.
            expect(entriesLike([e('1', '2026-10-01', { game: { rest: 1 } as MatchupGame })], { ...like, rest: 1 })).toHaveLength(1);
        });

        it("leads the meetings with this season's, then fills up from the seasons before", () => {
            const before = ['a', 'b', 'c'].map(id => ({ id, date: '2026-01-01', home: true, gf: 1, ga: 2, extra: null, box: null }));
            const met = meetingsOf(log, 'NYI', before, 5);
            expect(met.map(m => m.id)).toEqual(['4', '3', '2', 'a', 'b']);
            // Not in the numbers yet: the score alone.
            expect(met[0]).toMatchObject({ gf: 3, ga: 1, box: null });
            expect(meetingsOf(log, 'SEA', [], 5)).toEqual([]);
        });
    });

    it('ranks a value among the league, by the stat\'s own direction', () => {
        const ref = [1, 2, 2, 3, 4, 5, 6, 7, 8, 9]; // ascending, ten teams
        expect(leagueRank(ref, 9, true)).toMatchObject({ rank: 1, of: 10, tied: false, worst: false });
        expect(fmtRank(leagueRank(ref, 9, true)!)).toBe('1st');
        expect(fmtRank(leagueRank(ref, 1, true)!)).toBe('Last');
        // lower is better: the smallest value is 1st, the largest is last
        expect(fmtRank(leagueRank(ref, 1, false)!)).toBe('1st');
        expect(fmtRank(leagueRank(ref, 9, false)!)).toBe('Last');
        // ties share the better rank and say so
        expect(fmtRank(leagueRank(ref, 2, true)!)).toBe('T-8th');
        // a team the reference left out is ranked as if added
        expect(leagueRank(ref, 3.5, true)).toMatchObject({ rank: 7, of: 11 });
    });

    it('shows no rank until enough teams are ranked', () => {
        expect(leagueRank([1, 2, 3], 2, true)).toBeNull();
        expect(leagueRank(undefined, 2, true)).toBeNull();
        expect(leagueRank([1, 2, 3, 4, 5, 6, 7, 8], null, true)).toBeNull();
    });
});
