// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { LiveGame, LiveGoal } from '@/lib/matchup/lifecycle';
import type { TickerGame } from '@/lib/matchup/ticker';
import { Tonight, useDayScores } from './Tonight';

const DAY = '2026-12-31';
const NOW = Date.parse(`${DAY}T20:00:00Z`);
const games: TickerGame[] = [
    { id: '2026020645', startTimeUtc: `${DAY}T19:00:00Z`, gameState: 'FUT', away: { tri: 'WSH', name: 'Capitals', logoUrl: '/logos/WSH.svg' }, home: { tri: 'CBJ', name: 'Blue Jackets', logoUrl: '/logos/CBJ.svg' } },
];
const goal = (away: number, home: number, who: string): LiveGoal => ({ side: 'away', away, home, when: `P1 ${away}:00`, sec: away * 60, at: away * 60, who, assists: [], tags: [] });
const score = (...goals: LiveGoal[]): LiveGame => ({ id: games[0].id, state: 'LIVE', period: 1, periodType: 'REG', clock: '10:00', intermission: false, lastPeriodType: null, away: { score: goals.length, sog: 5 }, home: { score: 0, sog: 5 }, goals });

let answer: LiveGame;
let calls = 0;
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const marks = () => [...document.querySelectorAll<HTMLElement>('[data-goal]')].map(li => [li.dataset.goal!.split(':')[1], li.dataset.mark].filter(Boolean).join(' '));

/** The slate under the strip, asking for the same day. */
function Page() {
    return <p>on {Object.keys(useDayScores(DAY, games).live).length}</p>;
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    calls = 0;
    vi.stubGlobal('fetch', async () => (calls++, Response.json({ games: [answer] })));
    vi.stubGlobal('scrollBy', vi.fn());
    vi.stubGlobal('scrollTo', vi.fn());
    Element.prototype.scrollTo = vi.fn() as never;
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const open = (initial: LiveGame | null) => render(<Tonight date={DAY} games={games} initial={initial && { [initial.id]: initial }}><Page /></Tonight>);

it('shows nothing until there is a goal, then the first one as news, on one poll for the whole page', async () => {
    answer = score();
    open(null);
    await pass(0);
    expect(screen.queryByRole('region', { name: 'Latest goals' })).toBeNull();
    expect(screen.getByText('on 1')).toBeTruthy();
    expect(calls).toBe(1);

    answer = score(goal(1, 0, 'A. Ovechkin'));
    await pass(30_000);
    expect(calls).toBe(2);
    expect(marks()).toEqual(['1-0 new']);
    expect(screen.getByRole('status').textContent).toContain('Goal, Capitals: A. Ovechkin');
    // Room is made without moving the page.
    expect(window.scrollBy).toHaveBeenCalledTimes(1);

    await pass(12_000);
    expect(marks()).toEqual(['1-0']);
    expect(screen.getByRole('status').textContent).toBe('');
});

it('does not announce the goals there were when the page opened', async () => {
    answer = score(goal(1, 0, 'A. Ovechkin'), goal(2, 0, 'T. Wilson'));
    open(score(goal(1, 0, 'A. Ovechkin')));
    expect(marks()).toEqual(['1-0']);
    await pass(0);
    expect(marks()).toEqual(['2-0', '1-0']);
    expect(window.scrollBy).not.toHaveBeenCalled();

    answer = score(goal(1, 0, 'A. Ovechkin'));
    await pass(30_000);
    expect(marks()).toEqual(['2-0 gone', '1-0']);
    await pass(12_000);
    expect(marks()).toEqual(['1-0']);
});
