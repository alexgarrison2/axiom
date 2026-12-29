import { describe, expect, it } from 'vitest';
import { calculateTeamStats } from '../calculate';
import { buildTotals, metricValue } from '../chart-metrics';
import { RANGE_FILTERS } from '../filter';
import { packGames, parseGameRow, unpackGames } from '../game-row';

/*
 * 29 shots against, one of them into the empty net: the goalie faced 28 and saved
 * 27. Three goals: the one that beat him in the 2nd, the empty-net one and an own
 * goal in the 3rd, which is no shot at all.
 */
const raw = {
    game_id: '2026020001', game_date: '2026-10-01', team: 'Oilers', opponent: 'Flames', home_away: 'Home', result: 'RL',
    goals_for: '0', goals_ag: '3', goals_ag_1P: '0', goals_ag_2P: '1', goals_ag_3P: '2', emptynet_goalsagainst: '1',
    sog_ag: '29', sog_ag_1P: '10', sog_ag_2P: '10', sog_ag_3P: '9',
    saves_for: '27', saves_for_1P: '10', saves_for_2P: '9', saves_for_3P: '8',
    shots_faced: '28', shots_faced_1P: '10', shots_faced_2P: '10', shots_faced_3P: '8',
};
const game = parseGameRow(raw, n => ({ Oilers: 'EDM', Flames: 'CGY' })[n])!;

describe('team save % is saves over the shots the goalie faced', () => {
    it('leaves empty-net and own goals out, for the game and for each period', () => {
        const sv = (p?: '1st' | '2nd' | '3rd' | 'OT') => calculateTeamStats('EDM', [game], p).sv_pct;
        expect(sv()).toBeCloseTo((27 / 28) * 100, 9);
        expect([sv('1st'), sv('2nd'), sv('3rd'), sv('OT')]).toEqual([100, 90, 100, 0]);
        expect(calculateTeamStats('EDM', [game]).sa_per_game).toBe(29);
    });

    it('is the same number in the chart, the filter and after packing', () => {
        expect(metricValue('sv', buildTotals([game]))).toBeCloseTo((27 / 28) * 100, 9);
        expect(RANGE_FILTERS.find(f => f.key === 'svp')!.get(game)).toBeCloseTo(27 / 28, 9);
        expect(unpackGames(packGames([game]))[0]).toMatchObject({ saves: 27, faced: 28, p: { saves: [10, 9, 8, 0], faced: [10, 10, 8, 0] } });
    });
});
