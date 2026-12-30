import { describe, expect, it } from 'vitest';
import {
    DEFAULT_FILTER,
    american,
    attemptsPer,
    barFor,
    boostFor,
    buildRows,
    categoryOf,
    cutGames,
    fairAmerican,
    filterRows,
    fromBoard,
    fromLog,
    goalsIn,
    lastN,
    likeTonight,
    lineFor,
    onlyGame,
    seasonLabel,
    sortRows,
    spotRate,
    streak,
    tapeTotals,
    toggleCut,
    tonightCuts,
    tried,
    unitsFor,
    usage,
    type Game,
    type LogRow,
    type PropGame,
    type PropPlayer,
    type PropsDoc,
    type SkaterLogRow,
} from '../model';

// [date, opp, home, toi, g, a, sog, ppp, prev]
const log = (sog: number[], prevFrom = 0): LogRow[] => sog.map((s, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, 'BOS', 1, 18, s >= 4 ? 1 : 0, 0, s, 0, i < prevFrom ? 1 : 0]);

const player = (over: Partial<PropPlayer>): PropPlayer => ({
    id: 1, name: 'Test Skater', team: 'EDM', pos: 'C', unit: 'F1', pp: 1, move: null, mates: [], gp: 3, gp_prev: 82,
    cur: {}, prev: {}, log: log([1, 2, 3, 4, 5]), game: 1, opp: 'SEA', home: 1, toi: 20, fair: {}, book: {}, ...over,
});

const doc = (players: PropPlayer[]): PropsDoc => ({
    generated_at: '', season: '20262027', prev_season: '20252026', slate_date: '2026-10-03', log_games: 20,
    games: [], allowed: { SEA: { sogF: [21.4, 3], sogD: [8.1, 20], pk: [78.2, 2] }, BOS: {}, NYR: {} }, players, book_source: 'bovada', book_fetched_at: null,
});

const sog = categoryOf('sog');

describe('props model', () => {
    it('grades on the posted SOG line, the one priced closest to even when there are several', () => {
        const p = player({ book: { sog25: { over: -110, under: -110, imp: 0.5, devig: true }, sog35: { over: 200, under: -250, imp: 0.3, devig: true } } });
        expect(lineFor(p, sog, 'book').key).toBe('sog25');
        expect(lineFor(player({}), sog, 'book').key).toBe('sog15');
        expect(lineFor(p, sog, 'sog35').key).toBe('sog35');
    });

    it('counts windows and streaks against the line', () => {
        const p = player({});
        const o25 = sog.lines[1];
        expect(lastN(p, sog, o25, 3)).toEqual({ hits: 3, n: 3 });
        expect(lastN(p, sog, o25, 10)).toEqual({ hits: 3, n: 5 });
        expect(streak(p, sog, o25)).toBe(3);
    });

    it('flags a plus-money point scorer whose linemate is -200 or shorter', () => {
        const star = player({ id: 2, name: 'Star', book: { p1: { over: -250, imp: 0.714, devig: false } } });
        const wing = player({ id: 3, name: 'Wing', mates: [2], book: { p1: { over: 110, imp: 0.476, devig: false } } });
        const fav = player({ id: 4, name: 'Fav', mates: [2], book: { p1: { over: -130, imp: 0.565, devig: false } } });
        const byId = new Map([star, wing, fav].map(p => [p.id, p]));
        expect(boostFor(wing, byId)?.mate.name).toBe('Star');
        expect(boostFor(fav, byId)).toBeNull();
    });

    it('sorts missing values last and filters hot form', () => {
        const hot = player({ id: 5, name: 'Hot', log: log([0, 0, 0, 0, 0, 3, 3, 3, 3, 3], 5), gp: 0, prev: { sog25: 10 }, gp_prev: 80, fair: { sog15: 0.7 }, book: { sog15: { over: -150, under: 120, imp: 0.58, devig: true } } });
        const cold = player({ id: 6, name: 'Cold', log: log([0, 0, 0, 0, 0]), fair: { sog15: 0.4 } });
        const rows = buildRows(doc([hot, cold]), 'tonight', sog, 'book');
        expect(sortRows(rows, 'edge', 'desc').map(r => r.p.name)).toEqual(['Hot', 'Cold']);
        expect(sortRows(rows, 'edge', 'asc').map(r => r.p.name)).toEqual(['Hot', 'Cold']);
        expect(filterRows(rows, { ...DEFAULT_FILTER, hot: true }).map(r => r.p.name)).toEqual(['Hot']);
    });

    it("keeps one game's skaters, and one of its teams", () => {
        const slate = { ...doc([player({ id: 1 }), player({ id: 2, team: 'SEA', opp: 'EDM', home: 0 }), player({ id: 3, team: 'BOS', game: 2 })]), games: [{ id: 1, away: 'SEA', home: 'EDM' }, { id: 2, away: 'BOS', home: 'NYR' }] as PropGame[] };
        const one = onlyGame(slate, 1);
        expect([one.games.map(g => g.id), one.players.map(p => p.id)]).toEqual([[1], [1, 2]]);
        expect(filterRows(buildRows(one, 'tonight', sog, 'book'), { ...DEFAULT_FILTER, team: 'SEA' }).map(r => r.p.id)).toEqual([2]);
        expect(onlyGame(slate, 9)).toMatchObject({ games: [], players: [] });
    });

    it('ranks the opponent against his own position, and its penalty kill from the worst', () => {
        const [f, d] = [player({ id: 1 }), player({ id: 2, pos: 'D' })];
        const opp = (cat: 'sog' | 'ppp') => buildRows(doc([f, d]), 'tonight', categoryOf(cat), 'book').map(r => r.opp);
        expect(opp('sog')).toEqual([
            { stat: 'sog', group: 'F', value: 21.4, rank: 3, soft: 3 },
            { stat: 'sog', group: 'D', value: 8.1, rank: 20, soft: 20 },
        ]);
        // The second-best kill of three teams is the second softest.
        expect(opp('ppp')[0]).toEqual({ stat: 'pk', group: null, value: 78.2, rank: 2, soft: 2 });
        expect(buildRows({ ...doc([f]), allowed: undefined }, 'tonight', sog, 'book')[0].opp).toBeNull();
    });

    it('prints fair American prices', () => {
        expect(fairAmerican(0.6)).toBe('−150');
        expect(fairAmerican(0.4)).toBe('+150');
        expect(fairAmerican(0.05)).toBe('+1,900');
        expect(american(-1500)).toBe('−1,500');
        expect(fairAmerican(0.5)).toBe('EVEN');
        expect(fairAmerican(null)).toBe('—');
    });

    it('averages shot attempts over the games that carry them', () => {
        const rows: LogRow[] = [['2026-10-01', 'BOS', 1, 18, 0, 0, 2, 0, 0, 5], ['2026-10-02', 'BOS', 1, 18, 0, 0, 4, 0, 0, 7], ['2026-10-03', 'BOS', 1, 18, 0, 0, 1, 0, 0]];
        expect(attemptsPer(rows)).toBe(6);
        expect(attemptsPer(log([1, 2]))).toBeNull();
    });

    it('lays out his line and power-play unit from the posted chart, or from the board without one', () => {
        const a = player({ id: 1, name: 'A One', mates: [2] });
        const b = player({ id: 2, name: 'B Two', pp: 2, mates: [1] });
        const c = player({ id: 3, name: 'C Three', unit: 'D1', mates: [] });
        const chart = { f1: [['LW', 'B Two', 2], ['C', 'A One', 1], ['RW', 'No Log', null]], pp1: [['C', 'A One', 1], ['LD', 'C Three', 3]] } as const;
        const u = unitsFor(a, chart as never, [a, b, c]);
        expect(u.ev.map(r => r[0])).toEqual(['LW', 'C', 'RW']);
        expect(u.pp.map(r => r[2])).toEqual([1, 3]);
        const bare = unitsFor(a, undefined, [a, b, c]);
        expect(bare.ev.map(r => r[2])).toEqual([1, 2]);
        expect(bare.pp.map(r => r[2])).toEqual([1, 3]);
        expect(unitsFor(player({ unit: null, pp: null }), chart as never, [a])).toEqual({ ev: [], pp: [] });
    });
});

describe('the opened row', () => {
    const fair = { sog15: 0.6319, sog25: 0.3793 };

    it('reads hit rates against the book, else pony xG, else his season', () => {
        const [o15, o25] = sog.lines;
        const priced = player({ fair, book: { sog15: { over: -145, under: 110, imp: 0.5541, devig: true } } });
        expect(barFor(priced, o15)).toEqual({ by: 'book', v: 0.5541 });
        expect(barFor(priced, o25)).toEqual({ by: 'model', v: 0.3793 });
        expect(barFor(player({ gp: 10, cur: { sog15: 6 } }), o15)).toEqual({ by: 'season', v: 0.6 });
        expect(barFor(player({ gp: 0, gp_prev: 0 }), o15)).toBeNull();
    });

    it('sets the last 5 against the last 20', () => {
        const games: Game[] = Array.from({ length: 25 }, (_, i) => ({
            r: [`2026-11-${String(i + 1).padStart(2, '0')}`, 'BOS', 1, i < 20 ? 18 : 22, 0, 0, 2, 0, 0, i < 20 ? 4 : 8],
            ago: 0,
            pp: 2,
        }));
        const by = Object.fromEntries(usage(games).map(u => [u.key, u]));
        expect(by.toi).toEqual({ key: 'toi', now: 22, base: 19 });
        expect(by.att).toEqual({ key: 'att', now: 8, base: 5 });
        expect(by.sog).toEqual({ key: 'sog', now: 2, base: 2 });
        expect(by.pp.now).toBe(2);
        expect(by.xg.now).toBeNull();
    });

    it('sums a tape: counts as totals, volume per game, xG only where scraped', () => {
        const t = tapeTotals([
            { r: ['2026-11-01', 'BOS', 1, 20, 1, 0, 3, 0, 0, 5], ago: 0, pp: 2, xg: 0.4, ppg: 0 },
            { r: ['2026-11-03', 'NYR', 0, 22, 1, 2, 1, 1, 0, 3], ago: 0, pp: 4, xg: null, ppg: 1 },
        ]);
        expect(t).toEqual({ n: 2, g: 2, a: 2, ppp: 1, ppg: 1, sog: 2, att: 4, toi: 21, pp: 3, xg: { n: 1, g: 1, xg: 0.4 } });
        expect(tapeTotals([]).sog).toBeNull();
        expect(tapeTotals(fromBoard(player({}))).ppg).toBeNull();
    });

    it('stacks the tries that did not count', () => {
        const r: LogRow = ['2026-11-01', 'BOS', 1, 20, 1, 1, 3, 0, 0, 7];
        expect(['sog', 'g', 'pts'].map(k => tried(categoryOf(k as 'sog'), r))).toEqual([4, 2, 0]);
        expect(tried(sog, ['2026-11-01', 'BOS', 1, 20, 0, 0, 3, 0, 0])).toBe(0);
    });

    it('tells goals from assists where a stack mixes them', () => {
        const g: Game = { r: ['2026-11-01', 'BOS', 1, 20, 2, 1, 5, 2, 0], ago: 0, ppg: 1 };
        expect((['pts', 'ppp', 'sog', 'a'] as const).map(k => goalsIn(categoryOf(k), g))).toEqual([2, 1, null, null]);
        expect(goalsIn(categoryOf('ppp'), { ...g, ppg: undefined })).toBeNull();
    });
});

describe('picking his games', () => {
    // [date, opp, home, toi, g, a, sog, ppp, att, gameId, team, ppToi, ixG, ppGoals, day, b2b]
    const row = (date: string, opp: string, home: number, shots: number, day: number | null = 0, b2b = 0): SkaterLogRow => [date, opp, home, 20, 0, 0, shots, 0, shots + 2, 1, 'EDM', 3, 0.2, 0, day, b2b];
    const games = fromLog(
        [
            row('2024-12-01', 'SEA', 0, 4),
            row('2026-01-05', 'BOS', 0, 1),
            row('2026-01-09', 'SEA', 1, 3, 1),
            row('2026-10-05', 'CGY', 0, 2, 0, 1),
            row('2026-10-09', 'NYR', 1, 0, null),
            row('2026-10-12', 'BOS', 0, 5),
        ],
        2026,
    );
    const dates = (list: Game[]) => list.map(g => g.r[0].slice(2));
    const p = player({ team: 'EDM', opp: 'SEA', home: 0, log: games.slice(-2).map(g => g.r), cur: { sog15: 7 }, gp: 10, vs: { n: 4, sog15: 3 } });
    const o15 = sog.lines[0];

    it('knows the season, the time of day, the rest and the division of each game', () => {
        expect(games.map(g => g.ago)).toEqual([2, 1, 1, 0, 0, 0]);
        expect(games.map(g => g.r[8])).toEqual([1, 1, 1, 0, 0, 0]);
        expect(games.map(g => g.day)).toEqual([false, false, true, false, null, false]);
        expect(games.map(g => g.division)).toEqual([true, false, true, true, false, false]);
        expect(games[3].b2b).toBe(true);
        expect(seasonLabel(games[0].r[0])).toBe('24-25');
    });

    it('stacks situations and swaps one for another of its kind', () => {
        expect(dates(cutGames(games, ['road', 'night', 'nondiv'], 'SEA'))).toEqual(['26-01-05', '26-10-12']);
        expect(dates(cutGames(games, ['vs'], 'SEA'))).toEqual(['24-12-01', '26-01-09']);
        // A puck drop nobody knows is neither day nor night.
        expect(cutGames(games, ['day'], 'SEA').length + cutGames(games, ['night'], 'SEA').length).toBe(5);
        expect(toggleCut(['road', 'night'], 'home')).toEqual(['night', 'home']);
        expect(toggleCut(['night', 'home'], 'night')).toEqual(['home']);
    });

    it('describes tonight in the same terms', () => {
        const game = { id: 1, start: '', day: 0, home: 'SEA', away: 'EDM', home_xg: null, away_xg: null, total: null, priced: true, rest: { home: 3, away: 1 } } satisfies PropGame;
        expect(tonightCuts(p, game)).toEqual(['road', 'night', 'div', 'b2b']);
        expect(tonightCuts({ home: 1 }, { ...game, day: null, away: 'BOS' })).toEqual(['home', 'nondiv']);
    });

    it('counts a hit rate over the newest games that fit', () => {
        expect(spotRate('l5', p, sog, o15, games, [])).toEqual({ hits: 3, n: 5 });
        expect(spotRate('l5', p, sog, o15, games, ['road'])).toEqual({ hits: 3, n: 4 });
        // Road counts this season and last; under Home it shows what switching to it would give.
        expect(spotRate('road', p, sog, o15, games, [])).toEqual({ hits: 2, n: 3 });
        expect(spotRate('road', p, sog, o15, games, ['home'])).toEqual({ hits: 2, n: 3 });
        expect(spotRate('road', p, sog, o15, games, ['cur'])).toEqual({ hits: 2, n: 2 });
        // Meetings go back as far as there are any.
        expect(spotRate('vs', p, sog, o15, games, [])).toEqual({ hits: 2, n: 2 });
    });

    it('counts only games like tonight on the board, as his opened row does', () => {
        const game = { id: 1, start: '', day: 0, home: 'SEA', away: 'EDM', home_xg: null, away_xg: null, total: null, priced: true, rest: { home: 3, away: 2 } } satisfies PropGame;
        // Road, night, in the division: Seattle two seasons ago and Calgary this one.
        const like = { slate_date: '2026-10-14', players: { [p.id]: likeTonight(p, game, games) } };
        expect(like.players[p.id].log.map(r => r[1])).toEqual(['SEA', 'CGY']);
        const board = { ...doc([p, player({ id: 2, name: 'No File' })]), games: [game] };
        const plain = buildRows(board, 'tonight', sog, 'book');
        const [his, other] = buildRows(board, 'tonight', sog, 'book', like);
        expect(his.cuts).toEqual(['road', 'night', 'div']);
        for (const [key, spot] of [['l5', 'l5'], ['l20', 'l20'], ['szn', 'cur'], ['h2h', 'vs']] as const) expect(his[key], key).toEqual(spotRate(spot, p, sog, o15, games, his.cuts!));
        expect([his.l5, his.szn, his.h2h, his.streak]).toEqual([{ hits: 2, n: 2 }, { hits: 1, n: 1 }, { hits: 1, n: 1 }, 2]);
        // His volume, his price and his form stay those of all his games.
        expect([his.att, his.edge, his.hot]).toEqual([plain[0].att, plain[0].edge, plain[0].hot]);
        // One whose games are not known has none, rather than all of them.
        expect(other.l5.n).toBe(0);
        expect(plain[0].cuts).toBeNull();
    });

    it('sorts a rate from a few games like tonight after the rest, and only then', () => {
        const game = { id: 1, start: '', day: null, home: 'SEA', away: 'EDM', home_xg: null, away_xg: null, total: null, priced: true } satisfies PropGame;
        const some = { log: log([2, 2, 2, 2, 0]), cur: { n: 5 }, prev: { n: 0 }, vs: { n: 0 } };
        const one = { ...some, log: log([2]) };
        const board = { ...doc([player({ id: 1, name: 'Once', log: log([2]) }), player({ id: 2, name: 'Often', log: some.log })]), games: [game] };
        const names = (like?: Parameters<typeof buildRows>[4]) => sortRows(buildRows(board, 'tonight', sog, 'book', like), 'l5', 'desc').map(r => r.p.name);
        expect(names()).toEqual(['Once', 'Often']);
        expect(names({ slate_date: '', players: { 1: one, 2: some } })).toEqual(['Often', 'Once']);
    });

    it('falls back to the rates the board carries until his games are in', () => {
        expect(spotRate('l5', p, sog, o15, null, [])).toEqual({ hits: 1, n: 2 });
        expect(spotRate('cur', p, sog, o15, null, [])).toEqual({ hits: 7, n: 10 });
        expect(spotRate('vs', p, sog, o15, null, [])).toEqual({ hits: 3, n: 4 });
        expect(spotRate('road', p, sog, o15, null, [])).toBeNull();
    });
});
