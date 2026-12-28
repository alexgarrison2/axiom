// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { GradedLeg, GradedSlip } from '@/lib/bets/types';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import { DayBets } from './DayBets';
import { CardLegs } from './legs';

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

const leg = (name: string, over: Partial<GradedLeg> = {}): GradedLeg => ({
    leg: {
        kind: 'count',
        games: [{ gameId: '2026020624', date: '2026-12-28', away: 'SJS', home: 'WPG' }],
        of: [{ gameId: '2026020624', tri: 'SJS', playerId: 1, name }],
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
const slip = (id: string, over: Partial<GradedSlip>): GradedSlip => ({ id, stake: 5, odds: 264, toWin: 13.2, status: 'live', legs: [leg('Macklin Celebrini')], ...over });
const live: LiveGame = { id: '2026020624', state: 'LIVE', period: 2, periodType: 'REG', clock: '12:41', intermission: false, lastPeriodType: null, away: { score: 1, sog: 9 }, home: { score: 0, sog: 7 } };

it('puts every slip of the day in one card, open ones first, with the money added up', () => {
    render(
        <DayBets
            date="2026-12-28"
            live={{ '2026020624': live }}
            slips={[
                slip('lost', { status: 'lost', legs: [leg('Lost Man', { status: 'lost' })] }),
                slip('won', { status: 'won', stake: 10, toWin: 20, legs: [leg('Won Man', { status: 'won', value: 4 })] }),
                slip('open', { legs: [leg('Macklin Celebrini'), leg('Will Smith', { status: 'won', value: 5 })] }),
            ]}
        />,
    );
    const card = screen.getByRole('region', { name: 'My bets' });
    expect(within(card).getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['2-leg parlay', 'Single', 'Single']);
    const totals = [...card.querySelectorAll('dl > div')].map(d => d.textContent);
    expect(totals).toEqual(['Staked$20.00', 'To win$13.20', 'Net+$15.00']);
    // The live leg shows its count and the game's clock.
    const row = screen.getByText('Macklin Celebrini').closest('li')!;
    expect(row.textContent).toContain('P2 12:41');
    expect(row.textContent).toContain('2/4');
});

it('shows when a leg starts, with the day when it is not this one', () => {
    vi.stubEnv('TZ', 'America/Chicago');
    const later = { ...leg('Later Man').leg, games: [{ gameId: '2026020630', date: '2026-12-29', away: 'SJS', home: 'WPG' }] };
    render(
        <DayBets date="2026-12-28" live={{}} slips={[slip('s', { status: 'pending', legs: [leg('Tonight Man', { status: 'pending', value: null }), leg('Later Man', { leg: later, status: 'pending', value: null, startsAt: '2026-12-30T00:30:00Z' })] })]} />,
    );
    const row = (name: string) => screen.getByText(name).closest('li')!.textContent;
    expect(row('Tonight Man')).toMatch(/4\+ SOG6:00\sPM$/);
    expect(row('Later Man')).toMatch(/4\+ SOGTue 6:30\sPM$/);
});

it('lists the same pick from two slips once on a game card', () => {
    render(<CardLegs legs={[leg('Macklin Celebrini'), leg('Macklin Celebrini'), leg('Will Smith')]} />);
    expect(within(screen.getByRole('list', { name: 'My bets' })).getAllByRole('listitem')).toHaveLength(2);
});
