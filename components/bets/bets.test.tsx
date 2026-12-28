// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Bets } from '@/hooks/useBets';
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
const bets = (slips: GradedSlip[], games: Bets['games'] = { [GAME]: live }): Bets => ({ date: '2026-12-28', slips, games, byGame: new Map([[GAME, slips.flatMap(s => s.legs.map(g => ({ g, slip: s })))]]) });

it('puts every slip of the day in one card, the closest to cashing first, with the money added up', () => {
    render(
        <DayBets
            bets={bets([
                slip('lost', [leg('Lost Man', { status: 'lost' })], { status: 'lost' }),
                slip('won', [leg('Won Man', { status: 'won', value: 4 })], { status: 'won', stake: 10, toWin: 20 }),
                slip('two left', [leg('Far Man'), leg('Farther Man')]),
                slip('one left', [leg('Macklin Celebrini'), leg('Will Smith', { status: 'won', value: 5 })]),
            ])}
        />,
    );
    const card = screen.getByRole('region', { name: 'My bets' });
    expect([...card.querySelectorAll('[title$=" Man"], [title="Macklin Celebrini"]')].map(e => e.textContent)).toEqual(['Macklin Celebrini', 'Far Man', 'Farther Man', 'Won Man', 'Lost Man']);
    expect([...card.querySelectorAll('dl > div')].map(d => d.textContent)).toEqual(['Staked$25.00', 'To win$26.40', 'Net+$15.00']);
    expect(within(card).getAllByText(/legs won/).map(e => e.textContent)).toEqual(['1 of 2 legs won', '0 of 2 legs won']);
    const row = screen.getByText('Macklin Celebrini').closest('li')!;
    expect(row.textContent).toBe('Macklin Celebrini4+ SOG2/4, LiveP2 12:41');
    expect(row.querySelectorAll('.bg-current')).toHaveLength(2);
});

it('shows when a leg starts, with the day when it is not this one', () => {
    vi.stubEnv('TZ', 'America/Chicago');
    const later = { ...leg('Later Man').leg, games: [{ gameId: '2026020630', date: '2026-12-29', away: 'SJS', home: 'WPG' }] };
    const waiting = { status: 'pending', value: null } as const;
    render(<DayBets bets={bets([slip('s', [leg('Tonight Man', waiting), leg('Later Man', { ...waiting, leg: later, startsAt: '2026-12-30T00:30:00Z' })], { status: 'pending' })], {})} />);
    const row = (name: string) => screen.getByText(name).closest('li')!.textContent;
    expect(row('Tonight Man')).toMatch(/Open6:00\sPM$/);
    expect(row('Later Man')).toMatch(/OpenTue 6:30\sPM$/);
});

it('opens the rest of the parlay under a tapped player, on every slip he is on', () => {
    render(<CardLegs gameId={GAME} bets={bets([slip('a', [leg('Macklin Celebrini'), leg('Will Smith')]), slip('b', [leg('Macklin Celebrini'), leg('Kyle Connor')])])} />);
    const list = screen.getByRole('list', { name: 'My bets' });
    // The pick shared by both slips is one row.
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    const player = within(list).getByRole('button', { name: /Celebrini/ });
    expect(player.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(player);
    const opened = document.getElementById(player.getAttribute('aria-controls')!)!;
    expect(within(opened).getAllByRole('heading', { name: 'Parlay' })).toHaveLength(2);
    expect([...opened.querySelectorAll('[title*=" "]')].map(e => e.textContent)).toEqual(['Will Smith', '4+ SOG', 'Kyle Connor', '4+ SOG']);
    fireEvent.click(player);
    expect(within(list).queryAllByRole('heading')).toHaveLength(0);
});
