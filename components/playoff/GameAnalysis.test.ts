import { describe, expect, it } from 'vitest';
import { aggregateSeries } from './GameAnalysis';
import type { PlayoffGameAnalysis, PlayoffGoalieGameStat } from './types';

const goalie = (playerId: string, shotsAgainst: number, saves: number, goalsAgainst: number): PlayoffGoalieGameStat => ({
    playerId, name: `Goalie ${playerId}`, teamTriCode: 'BOS', toiSeconds: 1800, shotsAgainst, saves, goalsAgainst,
    xGA: 2, gsax: 2 - goalsAgainst, savePct: null, expectedSavePct: null,
});
const game = (gameNumber: number, goalies: PlayoffGoalieGameStat[]) => {
    const team = (triCode: string) => ({ triCode, goals: 0, shots: 0, attempts: 0, xG: 0, xG5v5: 0, ppGoals: 0, ppOpps: 0, hits: 0 });
    return { gameId: String(gameNumber), gameNumber, homeTriCode: 'BOS', awayTriCode: 'MTL', homeSummary: team('BOS'), awaySummary: team('MTL'), shots: [], players: [], goalies, maxGameSeconds: 3600 } as unknown as PlayoffGameAnalysis;
};

describe('series goalie totals', () => {
    it('adds up each goalie on his own, save % from saves', () => {
        // Game 1: starter pulled for the reliever; an own goal is a goal against but no shot.
        const s = aggregateSeries([game(1, [goalie('1', 10, 6, 5), goalie('2', 0, 0, 0)]), game(2, [goalie('1', 30, 28, 2)])])!;
        const [one, two] = s.goalies;
        expect(one).toMatchObject({ playerId: '1', toiSeconds: 3600, shotsAgainst: 40, saves: 34, goalsAgainst: 7, savePct: 0.85, expectedSavePct: 0.9 });
        expect(two).toMatchObject({ playerId: '2', shotsAgainst: 0, savePct: null });
    });
});
