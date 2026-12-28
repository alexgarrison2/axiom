// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Bets } from '@/hooks/useBets';
import type { Placed } from '@/lib/bets/order';
import type { GradedLeg, GradedSlip } from '@/lib/bets/types';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import { DayBets } from './DayBets';
import { CardLegs } from './GameLegs';

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

const GAME = '2026020624';
const leg = (name: string, over: Partial<GradedLeg> = {}): GradedLeg => ({
    leg: {
        kind: 'count',
        games: [{ gameId: GAME, date: '2026-12-28', away: 'SJS', home: 'WPG' }],
        of: [{ gameId: GAME, tri: 'SJS', playerId: 1, name }],
        stats: ['shots'],
        side: 'over',
        line: 3.5,
        odds: -110,
    },
    status: 'live',
    value: 2,
    startsAt: '2026-12-29T00:00:00Z',
    ...over,
});
const slip = (id: string, legs: GradedLeg[], over: Partial<GradedSlip> = {}): GradedSlip => ({ id, stake: 5, odds: 264, toWin: 13.2, status: 'live', legs, ...over });
const live: LiveGame = { id: GAME, state: 'LIVE', period: 2, periodType: 'REG', clock: '12:41', intermission: false, lastPeriodType: null, away: { score: 1, sog: 9 }, home: { score: 0, sog: 7 } };
const bets = (slips: GradedSlip[], games: Bets['games'] = { [GAME]: live }): Bets => ({ date: '2026-12-28', slips, games, byGame: new Map([[GAME, slips.flatMap((s): Placed[] => s.legs.map(g => ({ g, slip: s })))]]) });

/** A row's dots as drawn: ● there, ○ to come, and the verdict in the one that decides. */
const drawn = (row: Element) =>
    [...row.querySelectorAll('.place-items-center.rounded-full')].map(d => (d.querySelector('.lucide-check') ? '✓' : d.querySelector('.lucide-x') ? '✕' : d.classList.contains('bg-current') ? '●' : '○')).join('');
/** Its text without what is for screen readers only. */
const seen = (row: Element) => {
    const copy = row.cloneNode(true) as Element;
    copy.querySelectorAll('.sr-only').forEach(e => e.remove());
    return copy.textContent;
};

it('puts every slip of the day in one card, the likeliest to cash first, with the money added up', () => {
    render(
        <DayBets
            bets={bets([
                slip('lost', [leg('Lost Man', { status: 'lost' })], { status: 'lost' }),
                slip('won', [leg('Won Man', { status: 'won', value: 4 })], { status: 'won', stake: 10, toWin: 20 }),
                slip('two left', [leg('Far Man'), leg('Farther Man')]),
                slip('one left', [leg('Tyler Toffoli'), leg('William Eklund', { status: 'won', value: 5 })]),
            ])}
        />,
    );
    const card = screen.getByRole('region', { name: 'My bets' });
    expect([...card.querySelectorAll('[title$=" Man"], [title="Tyler Toffoli"]')].map(e => e.textContent)).toEqual(['Tyler Toffoli', 'Far Man', 'Farther Man', 'Won Man', 'Lost Man']);
    expect([...card.querySelectorAll('dl > div')].map(d => d.textContent)).toEqual(['Staked$25.00', 'To win$26.40', 'Net+$15.00']);
    expect(within(card).getAllByText(/legs won/).map(e => e.textContent)).toEqual(['1 of 2 legs won', '0 of 2 legs won']);
    const row = (name: string) => screen.getByText(name).closest('li')!;
    expect(row('Tyler Toffoli').textContent).toBe('Tyler Toffoli4+ SOG2/4, Live');
    expect(row('Tyler Toffoli').querySelectorAll('.bg-current')).toHaveLength(2);
    // Two legs in one game share its clock, under the last of them.
    expect(row('William Eklund').textContent).toBe('William Eklund4+ SOG5/4, WonP2 12:41');
});

it('shows when a leg starts, with the day when it is not this one', () => {
    vi.stubEnv('TZ', 'America/Chicago');
    const later = { ...leg('Later Man').leg, games: [{ gameId: '2026020630', date: '2026-12-29', away: 'SJS', home: 'WPG' }] };
    const waiting = { status: 'pending', value: null } as const;
    render(<DayBets bets={bets([slip('s', [leg('Later Man', { ...waiting, leg: later, startsAt: '2026-12-30T00:30:00Z' }), leg('Tonight Man', waiting)], { status: 'pending' })], {})} />);
    expect([...document.querySelectorAll('[title$=" Man"]')].map(e => e.textContent)).toEqual(['Tonight Man', 'Later Man']);
    const row = (name: string) => screen.getByText(name).closest('li')!.textContent;
    expect(row('Tonight Man')).toMatch(/Open6:00\sPM$/);
    expect(row('Later Man')).toMatch(/OpenTue 6:30\sPM$/);
});

it('shows a player once on a game, and opens the rest of every slip he is on', () => {
    const two = { leg: { ...leg('Tyler Toffoli').leg, line: 1.5 } as GradedLeg['leg'], status: 'won' } as const;
    render(<CardLegs gameId={GAME} bets={bets([slip('a', [leg('Tyler Toffoli'), leg('William Eklund')]), slip('b', [leg('Tyler Toffoli', two), leg('Cole Perfetti')], { odds: 100 })])} />);
    const list = screen.getByRole('list', { name: 'My bets' });
    expect(within(list).getAllByRole('button').map(b => b.textContent)).toEqual([
        'Tyler Toffoli2+ 4+ SOG2/2, Won2/4, Live',
        'William Eklund4+ SOG2/4, Live',
        'Cole Perfetti4+ SOG2/4, Live',
    ]);
    const player = within(list).getByRole('button', { name: /Toffoli/ });
    // The second shot cashed 2+; the third and fourth are still needed.
    expect(drawn(player)).toBe('●✓○○');
    expect(player.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(player);
    // Each slip goes by his leg on it, the one that is nearly there first, without repeating him or this game's clock.
    const opened = document.getElementById(player.getAttribute('aria-controls')!)!;
    expect(within(opened).getAllByRole('heading').map(h => h.textContent)).toEqual(['2+ SOG', '4+ SOG']);
    expect([...opened.querySelectorAll('[title*=" "]')].map(e => e.textContent)).toEqual(['Cole Perfetti', '4+ SOG', 'William Eklund', '4+ SOG']);
    expect(opened.textContent).not.toContain('P2');
    fireEvent.click(player);
    expect(within(list).queryAllByRole('heading')).toHaveLength(0);
});

it('mutes a leg whose slip is already lost', () => {
    render(<CardLegs gameId={GAME} bets={bets([slip('a', [leg('Tyler Toffoli'), leg('William Eklund', { status: 'lost' })], { status: 'lost' }), slip('b', [leg('Cole Perfetti')])])} />);
    const rows = within(screen.getByRole('list', { name: 'My bets' })).getAllByRole('button');
    expect(rows.map(r => r.querySelector('[title]')!.textContent)).toEqual(['Cole Perfetti', 'Tyler Toffoli', 'William Eklund']);
    expect(rows.map(r => r.querySelector('[title]')!.className.includes('text-fg-3'))).toEqual([false, true, false]);
});

it('puts the verdict in the dot that decides, with no words beside it', () => {
    const who = { gameId: GAME, tri: 'WPG' };
    const count = (name: string, line: number, status: GradedLeg['status'], value: number): GradedLeg => leg(name, { leg: { ...leg(name).leg, line } as GradedLeg['leg'], status, value });
    const winner = (status: GradedLeg['status'], value: number): GradedLeg => leg('', { leg: { kind: 'count', games: leg('').leg.games, of: [who], minus: [{ gameId: GAME, tri: 'SJS' }], stats: ['goals'], side: 'over', line: 0 }, status, value });
    const rows = (...legs: GradedLeg[]) => {
        cleanup();
        render(<CardLegs gameId={GAME} bets={bets([slip('a', legs)])} />);
        return screen.getAllByRole('button').map(b => `${seen(b)} ${drawn(b)}`);
    };
    expect(rows(winner('won', 2), count('Short Man', 3.5, 'lost', 3), count('Tall Man', 1.5, 'won', 5))).toEqual(['WPGML ✓', 'Short Man4+ SOG ●●●✕', 'Tall Man2+ SOG ●✓']);
    expect(rows(winner('lost', -1), count('Wall Man', 27.5, 'won', 31), count('Sieve Man', 27.5, 'lost', 25))).toEqual(['WPGML ✕', 'Wall Man28+ SOG ✓', 'Sieve Man28+ SOG25/28 ✕']);
    // The card has the score right there; a slip does not.
    expect(rows(winner('live', 1))).toEqual(['WPGML ●']);
    cleanup();
    render(<DayBets bets={bets([slip('a', [winner('live', 1)])])} />);
    expect(seen(screen.getByText('WPG').closest('li')!)).toBe('WPGMLUp 1P2 12:41');
});
