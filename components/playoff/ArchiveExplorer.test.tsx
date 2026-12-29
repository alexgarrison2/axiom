import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ArchiveExplorer from './ArchiveExplorer';
import type { ArchiveGame, ArchiveSeries, PlayoffArchive } from './types';

const game = (n: number, score?: [number, number]): ArchiveGame => ({
    id: n, n, date: `2027-04-${10 + n}`, home: 'BOS', away: 'MTL', home_score: score?.[0] ?? null, away_score: score?.[1] ?? null,
    decision: score ? 'REG' : null, state: score ? 'final' : 'scheduled', analysis: !!score,
});
const series = (letter: string, round: 1 | 2 | 4, conference: 'East' | 'West' | null, wins: [number, number], games: ArchiveGame[] = []): ArchiveSeries => {
    const zero = { goals: 0, xg: 0, sog: 0, attempts: 0, ppGoals: 0, ppOpps: 0, hits: 0 };
    return {
        letter, round, roundLabel: `Round ${round}`, conference, top: { tri: 'BOS', seed: 'A1' }, bottom: { tri: 'MTL', seed: 'A2' }, topWins: wins[0], bottomWins: wins[1],
        winner: wins[0] === 4 ? 'BOS' : wins[1] === 4 ? 'MTL' : null, status: 'in_progress', games, totals: { BOS: zero, MTL: zero },
    };
};
const html = (...all: ArchiveSeries[]) => renderToStaticMarkup(<ArchiveExplorer archive={{ seasonLabel: '2026-27', year: 2027, teams: {}, h2h: {}, series: all } as unknown as PlayoffArchive} />);
const opened = (page: string) => ({ series: page.match(/id="series-([A-Z])-title"/)?.[1], section: page.match(/aria-checked="true"[^>]*>([^<]*)/)?.[1] });

describe('playoff page while the playoffs run', () => {
    it('opens on the first series still being played, on the Final once it is all over', () => {
        const [won, west] = [series('A', 1, 'East', [4, 2]), series('E', 1, 'West', [3, 3])];
        expect(opened(html(won, west, series('I', 2, 'East', [0, 0])))).toEqual({ series: 'E', section: 'West' });
        expect(opened(html(won, series('O', 4, null, [1, 1])))).toEqual({ series: 'O', section: 'Final' });
        expect(opened(html(won, series('O', 4, null, [4, 1])))).toEqual({ series: 'O', section: 'Final' });
    });

    it('shows a coming game without a score or a map, and no empty Games box or row of zeros', () => {
        const before = html(series('A', 1, 'East', [0, 0], [game(1)]));
        expect(before).toContain('Sun, Apr 11');
        expect(before).not.toMatch(/Shot map|Series totals/);
        const during = html(series('A', 1, 'East', [1, 0], [game(1, [3, 2]), game(2)]));
        expect(during.match(/for game/g)).toHaveLength(1);
        expect(during).toContain('Series totals');
        expect(html(series('A', 1, 'East', [0, 0]))).not.toContain('>Games<');
    });
});
