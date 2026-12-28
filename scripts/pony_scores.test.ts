import { describe, expect, it } from 'vitest';
import { buildGame } from '../lib/game/build';
import type { PonyConstants } from '../lib/game/analytics';
import PONY from '../public/data/pony_score.json';
import { augment, correct, GOALIE_COLS, rowsFor, SKATER_COLS, type SeasonDoc } from './pony_scores';

const C = PONY as unknown as PonyConstants;
const AWAY = [11, 12, 13, 14, 15, 19];
const HOME = [21, 22, 23, 24, 25, 29];
const team = (id: number, abbrev: string, score: number) => ({ id, abbrev, score });

/** Game `id`: home 21 scores from 22, or from `assist`, or on an `own` goal; `away` is the visitors' club that night. */
function game(id: number, { assist = 22, away = 'AAA', evOff = 0, own = false } = {}) {
    const spot = (n: number, teamId: number) => ({ playerId: n, teamId, positionCode: n % 10 === 9 ? 'G' : 'C', firstName: { default: 'P' }, lastName: { default: String(n) } });
    const pbp = {
        id, season: 20262027, gameDate: '2026-10-10', gameState: 'OFF', gameOutcome: { lastPeriodType: 'REG' }, periodDescriptor: { number: 3 },
        awayTeam: team(1, away, 0), homeTeam: team(2, 'BBB', 1),
        rosterSpots: [...AWAY.map(n => spot(n, 1)), ...HOME.map(n => spot(n, 2))],
        plays: [{ eventId: 1, periodDescriptor: { number: 1, periodType: 'REG' }, timeInPeriod: '05:00', situationCode: '1551', homeTeamDefendingSide: 'left', typeDescKey: 'goal',
            details: { xCoord: 80, yCoord: 10, scoringPlayerId: 21, assist1PlayerId: assist, eventOwnerTeamId: 2, goalieInNetId: 19, ...(own ? {} : { shotType: 'wrist' }) } },
            { eventId: 2, periodDescriptor: { number: 1, periodType: 'REG' }, timeInPeriod: '06:00', situationCode: '1551', homeTeamDefendingSide: 'left', typeDescKey: 'shot-on-goal',
            details: { xCoord: 60, yCoord: 10, shootingPlayerId: 22, eventOwnerTeamId: 2, goalieInNetId: 19, shotType: 'wrist' } }],
    };
    const shifts = { data: [...AWAY, ...HOME].flatMap(playerId => [1, 2, 3].map(period => ({ typeCode: 517, playerId, period, startTime: '00:00', endTime: '20:00' }))) };
    return buildGame({ pbp, shifts }, new Map([[1, 0.3], [2, 0.05]]), null, { ratings: new Map(AWAY.map(n => [n, { evOff, evDef: 0 }])) });
}

const DEC = new Map([[29, 'W'], [19, 'L']]);
const season = (): SeasonDoc => {
    const doc: SeasonDoc = { version: 1, season: '20262027', built_at: '', games: {}, players: {}, skater_cols: SKATER_COLS, skaters: [], goalie_cols: GOALIE_COLS, goalies: [] };
    rowsFor(game(2026020001), C, doc, DEC);
    rowsFor(game(2026020002, { away: 'CCC' }), C, doc, DEC); // the visitors play for another club by now
    return doc;
};
const assists = (doc: SeasonDoc, id: number) => doc.skaters.filter(r => r[0] === id && r[SKATER_COLS.indexOf('a1')] === 1).map(r => r[1]);

describe('a stored game read again', () => {
    it('keeps its rows when only our ratings moved', () => {
        const doc = season();
        const before = structuredClone(doc);
        expect(correct(game(2026020001, { evOff: 0.5 }), C, doc, DEC)).toBe(false);
        expect(doc).toEqual(before);
    });

    it('is replaced whole when the NHL credits another assist, and touches nothing else', () => {
        const doc = season();
        const before = structuredClone(doc);
        expect(correct(game(2026020001, { assist: 23 }), C, doc, DEC)).toBe(true);
        expect(assists(doc, 2026020001)).toEqual([23]);
        expect(assists(doc, 2026020002)).toEqual([22]);
        expect([doc.skaters.length, doc.goalies.length]).toEqual([before.skaters.length, before.goalies.length]);
        expect(doc.players).toEqual(before.players); // 11 stays with CCC
    });

    it('gets the columns it was stored without, also when the rest of the file has them', () => {
        const doc = season();
        const whole = structuredClone(doc);
        for (const r of [...doc.skaters, ...doc.goalies]) if (r[0] === 2026020001) r.length -= 3;
        augment(game(2026020001), doc, DEC);
        expect(doc).toEqual(whole);
    });

    it('turned into an own goal still counts against the goalie, but as no shot', () => {
        const doc = season();
        const cells = () => {
            const g = doc.goalies.find(r => r[0] === 2026020001 && r[1] === 19)!;
            const s = doc.skaters.find(r => r[0] === 2026020001 && r[1] === 21)!;
            const pick = (...cols: (typeof GOALIE_COLS)[number][]) => cols.map(c => g[GOALIE_COLS.indexOf(c)]);
            return { all: pick('sa', 'sv', 'ga'), hd: pick('hd_sa', 'hd_sv', 'hd_ga'), ev: pick('ev_sa', 'ev_sv', 'ev_ga'), scorer: [s[SKATER_COLS.indexOf('g')], s[SKATER_COLS.indexOf('sog')]] };
        };
        expect(cells()).toEqual({ all: [2, 1, 1], hd: [1, 0, 1], ev: [2, 1, 1], scorer: [1, 1] });
        expect(correct(game(2026020001, { own: true }), C, doc, DEC)).toBe(true);
        expect(cells()).toEqual({ all: [1, 1, 1], hd: [0, 0, 1], ev: [1, 1, 1], scorer: [1, 0] });
    });

    it('takes a goalie decision that came late', () => {
        const doc = season();
        doc.goalies.forEach(r => (r[GOALIE_COLS.indexOf('dec')] = ''));
        expect(correct(game(2026020002, { away: 'CCC' }), C, doc, DEC)).toBe(true);
        const dec = (id: number) => doc.goalies.filter(r => r[0] === id).map(r => r[GOALIE_COLS.indexOf('dec')]).sort();
        expect([dec(2026020001), dec(2026020002)]).toEqual([['', ''], ['L', 'W']]);
    });
});
