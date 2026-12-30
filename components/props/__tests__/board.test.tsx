// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PropsBoard from '../PropsBoard';
import type { LogRow, PropGame, PropPlayer, PropsDoc } from '../model';

const log: LogRow[] = Array.from({ length: 12 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, 'NYR', 1, 18, i % 2, 0, i % 5, 0, 0]);
const skater = (id: number, name: string, team: string, game: number, o: Partial<PropPlayer> = {}): PropPlayer => ({
    id, name, team, pos: 'C', unit: 'F1', pp: 1, move: null, mates: [], gp: 12, gp_prev: 82, cur: {}, prev: {}, log, game, opp: 'NYR', home: 1, toi: 18,
    fair: { sog15: 0.5, goal: 0.3 }, book: { sog15: { over: -110, under: -110, imp: 0.5, devig: true } }, ...o,
});
const match = (id: number, away: string, home: string): PropGame => ({ id, start: '2026-12-30T23:00:00Z', day: 0, home, away, home_xg: null, away_xg: null, total: null, priced: true, rest: { home: 1, away: 2 } });
const slate = (generated_at = 'a'): PropsDoc => ({
    generated_at, season: '20262027', prev_season: '20252026', slate_date: '2026-12-30', log_games: 20, games: [match(1, 'BUF', 'FLA'), match(2, 'EDM', 'BOS')],
    allowed: { FLA: { sogF: [20, 26] }, BUF: { sogF: [24, 2] } }, book_source: 'bovada', book_fetched_at: null,
    players: [skater(11, 'Sabre One', 'BUF', 1, { opp: 'FLA', home: 0 }), skater(12, 'Panther One', 'FLA', 1, { opp: 'BUF' }), skater(21, 'Oiler One', 'EDM', 2, { opp: 'BOS', home: 0 })],
});

/** Each test has slates of its own: a board keeps its data for the next game's. */
let build = 0;
beforeEach(() => {
    const doc = slate(`run ${++build}`);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => doc })));
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const board = async (game?: number) => {
    const { container } = render(<PropsBoard game={game} />);
    await act(async () => {});
    return container;
};
const names = (root: HTMLElement) => [...root.querySelectorAll('tbody th button')].map(b => b.textContent!.match(/(Sabre|Panther|Oiler) One/)?.[0]).sort();

describe("one game's props, in its matchup card", () => {
    it("holds that game's skaters alone, without what only a whole slate needs", async () => {
        const root = await board(1);
        expect(names(root)).toEqual(['Panther One', 'Sabre One']);
        expect(screen.queryByRole('heading')).toBeNull();
        expect(screen.queryByRole('searchbox')).toBeNull();
        expect(screen.queryByRole('group', { name: 'Games' })).toBeNull();
        expect(root.querySelector('thead')!.textContent).not.toMatch(/Opp/);
        // The opponent's rank stands under the name, amber when it is one of the softest.
        expect(root.querySelector('tbody')!.textContent).toMatch(/#26 to F/);
        expect([...root.querySelectorAll('.text-warn')].some(e => /#2 to F/.test(e.textContent!))).toBe(true);
    });

    it('shows one team, then both again', async () => {
        const root = await board(1);
        const buf = within(screen.getAllByRole('group', { name: 'Filters' })[0]).getByRole('button', { name: 'BUF' });
        fireEvent.click(buf);
        expect(names(root)).toEqual(['Sabre One']);
        fireEvent.click(buf);
        expect(names(root)).toEqual(['Panther One', 'Sabre One']);
    });

    it('carries the stat to the next game, with its rows there at once', async () => {
        await board(1);
        fireEvent.click(screen.getByRole('radio', { name: 'Goals' }));
        cleanup();
        const { container } = render(<PropsBoard game={2} />);
        expect(names(container)).toEqual(['Oiler One']);
        expect(screen.getByRole('radio', { name: 'Goals' }).getAttribute('aria-checked') ?? String((screen.getByRole('radio', { name: 'Goals' }) as HTMLInputElement).checked)).toBe('true');
        await act(async () => {});
        fireEvent.click(screen.getByRole('radio', { name: 'SOG' }));
    });

    it('says so for a game the board does not have', async () => {
        const root = await board(9);
        expect(root.textContent).toContain('No props for this game yet');
        expect(root.querySelector('table')).toBeNull();
    });
});

describe('the Props page', () => {
    it('keeps its heading, search and opponent column', async () => {
        const root = await board();
        expect(screen.getByRole('heading', { name: 'Props' })).toBeTruthy();
        expect(screen.getAllByRole('searchbox')).toHaveLength(2);
        expect(names(root)).toEqual(['Oiler One', 'Panther One', 'Sabre One']);
    });
});
