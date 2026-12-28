// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { GradedLeg, GradedSlip } from '@/lib/bets/types';
import { BetStrip } from './BetStrip';

afterEach(cleanup);

const leg = (gameId: string, name: string, over: Partial<GradedLeg> = {}): GradedLeg => ({
    leg: { gameId, date: '2026-12-28', away: 'SJS', home: 'WPG', odds: -110, kind: 'player', playerId: 1, name, tri: 'SJS', stat: 'assists', side: 'over', line: 0.5 },
    status: 'live',
    value: 0,
    ...over,
});
const slipOf = (...legs: GradedLeg[]): GradedSlip => ({ id: 's', stake: 5, odds: 264, toWin: 13.2, status: 'live', legs });
const show = (slip: GradedSlip, gameId: string) => render(<BetStrip bets={slip.legs.filter(l => l.leg.gameId === gameId).map(l => ({ ...l, slip }))} />);

it('starts with the legs on other games closed', () => {
    show(slipOf(leg('1', 'Here Man', { status: 'won', value: 1 }), leg('2', 'Away Man')), '1');
    const toggle = screen.getByRole('button', { name: /legs won, show the other legs/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Away Man')).toBeTruthy();
});

it('shows a same-game parlay once, with nothing to open', () => {
    show(slipOf(leg('1', 'One Man'), leg('1', 'Two Man')), '1');
    expect(screen.getByText('One Man')).toBeTruthy();
    expect(screen.getByText('Two Man')).toBeTruthy();
    expect(screen.getAllByText('$5.00 to win $13.20')).toHaveLength(1);
    expect(screen.queryByRole('button')).toBeNull();
});
