// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BetsPayload, GradedSlip, Status } from '@/lib/bets/types';
import { HINT_COOKIE } from '@/lib/bets/hint';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import type { Prediction } from '@/types/prediction';
import { useBets } from './useBets';
import { useLiveScores } from './useLiveScores';

const DAY = '2026-12-28';
const NOW = Date.parse('2026-12-29T01:00:00Z');
const MINUTE = 60_000;

/** What the site answers with next. */
let answer: unknown;
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const put = (state: 'hidden' | 'visible') => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    return act(async () => void document.dispatchEvent(new Event('visibilitychange')));
};
const away = async (ms: number) => {
    await put('hidden');
    await pass(ms);
    await put('visible');
    await pass(0);
};

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.stubGlobal('fetch', async () => Response.json(answer));
    document.cookie = `${HINT_COOKIE}=1`;
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('keeps the bets in the order they came in, whatever happens to them, until one comes or goes or the page was away', async () => {
    const game = { gameId: '2026029001', date: DAY, away: 'DAL', home: 'COL' };
    const slip = (id: string, status: Status = 'live'): GradedSlip => ({ id, stake: 1, odds: 100, toWin: 1, status, legs: [{ leg: { kind: 'event', event: 'overtime', yes: true, games: [game] }, status, value: null, startsAt: null }] });
    const say = (...slips: GradedSlip[]) => (answer = { slips, games: {}, poll: 15 } satisfies BetsPayload);
    say(slip('a'), slip('b'), slip('c'));
    const { result } = renderHook(() => useBets(DAY));
    const shown = () => result.current.slips.map(s => `${s.id} ${s.status}`);
    await pass(0);
    expect(shown()).toEqual(['a live', 'b live', 'c live']);

    // The server would now put them the other way round.
    say(slip('c', 'won'), slip('b'), slip('a', 'lost'));
    await pass(15_000);
    expect(shown()).toEqual(['a lost', 'b live', 'c won']);
    expect(result.current.byGame.get(game.gameId)!.map(p => [p.slip.status, p.was.status])).toEqual([['lost', 'live'], ['live', 'live'], ['won', 'live']]);
    await away(20 * MINUTE);
    expect(shown()).toEqual(['a lost', 'b live', 'c won']);

    await away(31 * MINUTE);
    expect(shown()).toEqual(['c won', 'b live', 'a lost']);
    expect(result.current.byGame.get(game.gameId)!.at(-1)!.was.status).toBe('lost');

    say(slip('a', 'lost'), slip('new'), slip('b'), slip('c', 'won'));
    await pass(15_000);
    expect(shown()).toEqual(['a lost', 'new live', 'b live', 'c won']);
});

it('keeps a game that ends in its place until the page was away', async () => {
    const [early, late] = ['1', '2'].map((id, i) => ({ id, date: DAY, startTimeUtc: new Date(NOW - (2 - i) * 60 * MINUTE).toISOString(), gameState: 'FUT' }) as Prediction);
    const score = (id: string, state: LiveGame['state']): LiveGame => ({ id, state, period: 3, periodType: 'REG', clock: '10:00', intermission: false, lastPeriodType: null, away: { score: 2, sog: 20 }, home: { score: 1, sog: 20 } });
    const games = [early, late];
    answer = { games: [score('1', 'LIVE'), score('2', 'LIVE')] };
    const { result } = renderHook(() => useLiveScores(DAY, games));
    const states = () => [result.current.live, result.current.order].map(m => games.map(p => m[p.id]?.state));
    await pass(0);
    expect(states()).toEqual([['LIVE', 'LIVE'], ['LIVE', 'LIVE']]);
    answer = { games: [score('1', 'OFF'), score('2', 'LIVE')] };
    await pass(30_000);
    expect(states()).toEqual([['OFF', 'LIVE'], ['LIVE', 'LIVE']]);
    await away(31 * MINUTE);
    expect(states()).toEqual([['OFF', 'LIVE'], ['OFF', 'LIVE']]);
});
