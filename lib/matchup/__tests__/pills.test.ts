import { describe, expect, it } from 'vitest';
import { seriesChip, teamChip } from '../pills';
import { fixture, withOverrides } from './fixtures';

const base = fixture('week3')[0];

describe('teamChip', () => {
    it('reads fatigue from the rest columns: a back-to-back before a third game in four nights before a long trip', () => {
        const rested = { isB2b: false, gamesInLast4: 1, roadTripGameN: 0 };
        const chip = (away: Partial<typeof base.away>) => teamChip(withOverrides(base, {}, { away: { ...rested, ...away } }), 'away')?.label ?? null;
        expect(chip({})).toBeNull();
        expect(chip({ roadTripGameN: 5 })).toBe('Trip G5');
        expect(chip({ roadTripGameN: 5, gamesInLast4: 3 })).toBe('3in4');
        expect(chip({ roadTripGameN: 5, gamesInLast4: 3, isB2b: true })).toBe('B2B');
    });

    it('marks a back-to-back even before a team has a counted game', () => {
        expect(teamChip(withOverrides(base, {}, { home: { gp: 0, isB2b: true } }), 'home')?.label).toBe('B2B');
    });
});

describe('seriesChip', () => {
    it('names the leader, or the tie', () => {
        const tri = base.home.team.triCode;
        expect(seriesChip(base, null)).toBeNull();
        expect(seriesChip(base, { away: 1, home: 3 })?.label).toBe(`${tri} 3-1`);
        expect(seriesChip(base, { away: 2, home: 2 })?.label).toBe('Tied 2-2');
    });
});

describe('playoff goalie line', () => {
    it('is parsed only for game_type 03', () => {
        const [po] = fixture('playoffs');
        expect(po.gameType).toBe('03');
        expect(po.away.goaliePo).toBe('61-50 | .907 | 2.71');
        for (const p of [...fixture('opening_night'), ...fixture('week3')]) {
            expect(p.home.goaliePo).toBeNull();
            expect(p.away.goaliePo).toBeNull();
        }
    });
});
