// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Bets } from '@/hooks/useBets';
import type { Placed } from '@/lib/bets/order';
import type { GradedLeg, GradedSlip } from '@/lib/bets/types';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import { DayBets } from './DayBets';
import { CardLegs } from './GameLegs';

/** jsdom lays nothing out and animates nothing: marks come on screen with `look`, and every move is over at once. */
class Watch {
    static on = new Set<Watch>();
    constructor(private seen: (e: { isIntersecting: boolean }[]) => void) {}
    observe() {
        Watch.on.add(this);
    }
    disconnect() {
        Watch.on.delete(this);
    }
    static look() {
        for (const w of [...Watch.on]) w.seen([{ isIntersecting: true }]);
    }
}
let flashes: { mark: Element; color: string }[] = [];

beforeEach(() => {
    flashes = [];
    Watch.on.clear();
    vi.stubGlobal('IntersectionObserver', Watch);
    vi.stubGlobal('scrollBy', () => {});
    Element.prototype.animate = function (frames) {
        const [{ backgroundColor, color = backgroundColor }] = frames as Keyframe[];
        if (color) flashes.push({ mark: this, color: String(color) });
        const move = { playState: 'finished', cancel: () => {}, onfinish: null as (() => void) | null };
        queueMicrotask(() => act(() => move.onfinish?.()));
        return move as unknown as Animation;
    };
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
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
/** The Jets to win, at `score` (theirs last, as the home team). */
const winner = (status: GradedLeg['status'], [away, home]: [number, number]): GradedLeg =>
    leg('', {
        leg: { kind: 'count', games: leg('').leg.games, of: [{ gameId: GAME, tri: 'WPG' }], minus: [{ gameId: GAME, tri: 'SJS' }], stats: ['goals'], side: 'over', line: 0 },
        status,
        value: home - away,
        against: away,
    });
const slip = (id: string, legs: GradedLeg[], over: Partial<GradedSlip> = {}): GradedSlip => ({ id, stake: 5, odds: 264, toWin: 13.2, status: 'live', legs, ...over });
const live: LiveGame = { id: GAME, state: 'LIVE', period: 2, periodType: 'REG', clock: '12:41', intermission: false, lastPeriodType: null, away: { score: 1, sog: 9 }, home: { score: 0, sog: 7 } };
const bets = (slips: GradedSlip[], games: Bets['games'] = { [GAME]: live }): Bets => ({ date: '2026-12-28', slips, games, byGame: new Map([[GAME, slips.flatMap((s): Placed[] => s.legs.map(g => ({ g, slip: s, was: s })))]]) });

const marks = (row: Element) => [...row.querySelectorAll('.place-items-center.rounded-full')];
/** A row's dots as drawn: ● there, ○ to come, and the verdict in the one that decides. */
const drawn = (row: Element) =>
    marks(row).map(d => (d.querySelector('.lucide-check') ? '✓' : d.querySelector('.lucide-x') ? '✕' : d.classList.contains('bg-current') ? '●' : '○')).join('');
/** A bet on the result as drawn: its places from the away end to the home end (▒ cashes, · does not), with the score where it stands. */
const ice = (row: Element) => {
    const rink = row.querySelector<HTMLElement>('[data-rink]')!;
    const puck = rink.querySelector<HTMLElement>('[data-puck]')!;
    const [from, to] = rink.dataset.rink!.split(' ').map(Number);
    const reach = (rink.querySelectorAll('.bg-fg-3\\/70').length) / 2;
    const verdict = puck.querySelector('.lucide-check') ? '✓' : puck.querySelector('.lucide-x') ? '✕' : '';
    return Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach)
        .map(p => (p === Number(puck.dataset.puck) ? `${puck.classList.contains('bg-current') ? '●' : '○'}${puck.textContent}${verdict}` : p >= from && p <= to ? '▒' : '·'))
        .join(' ');
};
/** Its text without what is for screen readers only. */
const seen = (row: Element) => {
    const copy = row.cloneNode(true) as Element;
    copy.querySelectorAll('.sr-only').forEach(e => e.remove());
    return copy.textContent;
};

it('puts every slip of the day in one card, in the order it is given, with the money added up', () => {
    render(
        <DayBets
            bets={bets([
                slip('one left', [leg('Tyler Toffoli'), leg('William Eklund', { status: 'won', value: 5 })]),
                slip('lost', [leg('Lost Man', { status: 'lost' })], { status: 'lost' }),
                slip('two left', [leg('Far Man'), leg('Farther Man')]),
                slip('won', [leg('Won Man', { status: 'won', value: 4 })], { status: 'won', stake: 10, toWin: 20 }),
            ])}
        />,
    );
    const card = screen.getByRole('region', { name: 'My bets' });
    expect([...card.querySelectorAll('[title$=" Man"], [title="Tyler Toffoli"]')].map(e => e.textContent)).toEqual(['Tyler Toffoli', 'Lost Man', 'Far Man', 'Farther Man', 'Won Man']);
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
    // Only a game that is on has a line, and only its legs are in cyan.
    expect(document.querySelectorAll('[class*="h-[3px]"]')).toHaveLength(0);
    expect(document.querySelectorAll('.text-brand')).toHaveLength(0);
});

it('tells a leg with nothing yet from one that has not started by the colour of its rings', () => {
    const late = { ...leg('Late Man').leg, games: [{ gameId: '2026020630', date: '2026-12-28', away: 'SEA', home: 'CGY' }] };
    render(<DayBets bets={bets([slip('s', [leg('Cold Man', { value: 0 }), leg('Late Man', { leg: late, status: 'pending', value: null })])])} />);
    const list = screen.getAllByRole('listitem').slice(1);
    expect(list.map(drawn)).toEqual(['○○○○', '○○○○']);
    expect(list.map(row => marks(row).map(m => m.closest('.text-brand, .text-fg-3')!.classList.contains('text-brand'))[0])).toEqual([true, false]);
    expect(list.map(row => row.querySelectorAll('[class*="h-[3px]"]').length)).toEqual([1, 0]);
});

it('shows a player once on a game, and opens the rest of every slip he is on', async () => {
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
    // Each slip goes by his leg on it, without repeating him or this game's clock.
    const opened = document.getElementById(player.getAttribute('aria-controls')!)!;
    expect(within(opened).getAllByRole('heading').map(h => h.textContent)).toEqual(['4+ SOG', '2+ SOG']);
    expect([...opened.querySelectorAll('[title*=" "]')].map(e => e.textContent)).toEqual(['William Eklund', '4+ SOG', 'Cole Perfetti', '4+ SOG']);
    expect(opened.textContent).not.toContain('P2');
    // Another player's slips open without shutting his: the row just tapped would move.
    const other = within(list).getByRole('button', { name: /Eklund/ });
    fireEvent.click(other);
    expect([player, other].map(b => b.getAttribute('aria-expanded'))).toEqual(['true', 'true']);
    fireEvent.click(player);
    await waitFor(() => expect(opened.hidden).toBe(true));
    expect(opened.childElementCount).toBe(0);
    expect(within(list).getAllByRole('heading')).toHaveLength(1);
});

it('mutes a leg whose slip is already lost', () => {
    render(<CardLegs gameId={GAME} bets={bets([slip('a', [leg('Tyler Toffoli'), leg('William Eklund', { status: 'lost' })], { status: 'lost' }), slip('b', [leg('Cole Perfetti')])])} />);
    const rows = within(screen.getByRole('list', { name: 'My bets' })).getAllByRole('button');
    expect(rows.map(r => r.querySelector('[title]')!.textContent)).toEqual(['Cole Perfetti', 'Tyler Toffoli', 'William Eklund']);
    expect(rows.map(r => r.querySelector('[title]')!.className.includes('text-fg-3'))).toEqual([false, true, false]);
});

it('puts the verdict in the dot that decides, with no words beside it', () => {
    const count = (name: string, line: number, status: GradedLeg['status'], value: number): GradedLeg => leg(name, { leg: { ...leg(name).leg, line } as GradedLeg['leg'], status, value });
    const rows = (...legs: GradedLeg[]) => {
        cleanup();
        render(<CardLegs gameId={GAME} bets={bets([slip('a', legs)])} />);
        return screen.getAllByRole('button').map(b => `${seen(b)} ${drawn(b)}`);
    };
    expect(rows(count('Short Man', 3.5, 'lost', 3), count('Tall Man', 1.5, 'won', 5))).toEqual(['Short Man4+ SOG ●●●✕', 'Tall Man2+ SOG ●✓']);
    expect(rows(count('Wall Man', 27.5, 'won', 31), count('Sieve Man', 27.5, 'lost', 25))).toEqual(['Wall Man28+ SOG ✓', 'Sieve Man28+ SOG25/28 ✕']);
});

it('plays a bet on the result out on the ice, with the score as the puck and the places that cash lit', () => {
    const on = (over: Partial<GradedLeg['leg'] & { kind: 'count' }>, score: [number, number] | null, status: GradedLeg['status'] = 'live', away = false) => {
        const g = winner(status, score ?? [0, 0]);
        const sides = g.leg as GradedLeg['leg'] & { kind: 'count' };
        if (away) [sides.of, sides.minus, g.value, g.against] = [sides.minus!, sides.of, -g.value!, g.value! + g.against!];
        if (!score) [g.value, g.against] = [null, undefined];
        cleanup();
        render(<CardLegs gameId={GAME} bets={bets([slip('a', [{ ...g, leg: { ...sides, ...over } as GradedLeg['leg'] }])])} />);
        return ice(screen.getByRole('button'));
    };
    // The Jets, at home, to win.
    expect(on({}, null, 'pending')).toBe('· · ○ ▒ ▒');
    expect(on({}, [0, 0])).toBe('· · ○0–0 ▒ ▒');
    expect(on({}, [1, 2])).toBe('· · · ●1–2 ▒');
    expect(on({}, [1, 3], 'won')).toBe('· · · ▒ ●1–3✓');
    expect(on({}, [2, 1], 'lost')).toBe('· ○2–1✕ · ▒ ▒');
    // Puck lines, on the road: their end is the left one. A rout stays on the ice.
    expect(on({ line: 1.5 }, [1, 0], 'live', true)).toBe('▒ ○1–0 · · ·');
    expect(on({ line: 1.5 }, [7, 0], 'live', true)).toBe('●7–0 · · · ·');
    expect(on({ line: -1.5 }, [0, 1], 'live', true)).toBe('▒ ▒ ▒ ●0–1 ·');
    expect(on({ line: 2.5 }, [0, 2])).toBe('· · · · · ○0–2 ▒');
    expect(on({ line: 0, side: 'exactly' }, [1, 1])).toBe('· · ●1–1 · ·');
    expect(on({ line: 2, side: 'exactly' }, [0, 3])).toBe('· · · · · ▒ ○0–3');
    // Settled by hand, with no score to place.
    cleanup();
    render(<CardLegs gameId={GAME} bets={bets([slip('a', [{ ...winner('won', [0, 0]), value: null, against: undefined }])])} />);
    expect(drawn(screen.getByRole('button'))).toBe('✓');
});

it('flashes the score with every goal, in red when it comes off the board, and says whose it is', () => {
    const at = (score: [number, number], status: GradedLeg['status'] = 'live') => <DayBets bets={bets([slip('a', [winner(status, score)])])} />;
    const { rerender } = render(at([0, 0]));
    const row = screen.getByTitle('WPG').closest('li')!;
    const next = (...to: Parameters<typeof at>) => {
        flashes = [];
        rerender(at(...to));
        Watch.look();
        return [ice(row), ...flashes.map(f => f.color)];
    };
    expect(row.textContent).toBe('WPGML0–0SJS 0–0 WPG, LiveP2 12:41');
    // The other team's crest is at its end; theirs starts the row.
    expect([...row.querySelectorAll('img')].map(i => i.getAttribute('src'))).toEqual(['/logos/WPG.svg', '/logos/SJS.svg']);
    expect(next([0, 1])).toEqual(['· · · ●0–1 ▒', 'currentColor']);
    expect(next([1, 1])).toEqual(['· · ○1–1 ▒ ▒', 'currentColor']);
    // Waved off.
    expect(next([0, 1])).toEqual(['· · · ●0–1 ▒', 'var(--neg)']);
    expect(next([0, 1], 'won')).toEqual(['· · · ●0–1✓ ▒', 'currentColor']);
});

it('flashes the dot that changed once it is on screen, in red when it is taken back', () => {
    const man = (value: number, over: Partial<GradedLeg> = {}, slipOver: Partial<GradedSlip> = {}) => (
        <CardLegs gameId={GAME} bets={bets([slip('a', [leg('Tyler Toffoli', { value, ...over })], slipOver)])} />
    );
    const { rerender } = render(man(2));
    const row = screen.getByRole('button');
    const flashed = () => {
        Watch.look();
        const list = flashes.map(f => `${marks(row).indexOf(f.mark) + 1} ${f.color}`);
        flashes = [];
        return list;
    };
    const next = (ui: ReturnType<typeof man>) => {
        rerender(ui);
        return flashed();
    };
    // What was there when the page opened is not news.
    expect(flashed()).toEqual([]);
    rerender(man(3));
    expect(flashes).toEqual([]);
    expect(flashed()).toEqual(['3 currentColor']);
    expect(next(man(2))).toEqual(['3 var(--neg)']);
    expect(drawn(row)).toBe('●●○○');
    // It came and went before anyone looked.
    rerender(man(3));
    expect(next(man(2))).toEqual([]);

    expect(next(man(4, { status: 'won' }))).toEqual(['3 currentColor', '4 currentColor']);
    expect(drawn(row)).toBe('●●●✓');
    expect(next(man(3))).toEqual(['4 var(--neg)']);
    expect(next(man(3, { status: 'lost' }, { status: 'lost' }))).toEqual(['4 var(--neg)']);
    expect(drawn(row)).toBe('●●●✕');

    // Still open on a slip that is gone: it no longer matters.
    expect(next(man(3, {}, { status: 'lost' }))).toEqual([]);
    expect(next(man(2, {}, { status: 'lost' }))).toEqual([]);
});

it('flashes an under in its plain colour both ways, and a long count as its box and then its verdict', () => {
    const one = (line: number, side: 'over' | 'under', value: number, status: GradedLeg['status'] = 'live') => (
        <CardLegs gameId={GAME} bets={bets([slip('a', [leg('Wall Man', { value, status, leg: { ...leg('Wall Man').leg, line, side } as GradedLeg['leg'] })])])} />
    );
    const colors = (from: ReturnType<typeof one>, ...to: ReturnType<typeof one>[]) => {
        cleanup();
        const { rerender } = render(from);
        return to.map(ui => {
            flashes = [];
            rerender(ui);
            Watch.look();
            return flashes.map(f => f.color).join();
        });
    };
    expect(colors(one(3.5, 'under', 1), one(3.5, 'under', 2), one(3.5, 'under', 1))).toEqual(['currentColor', 'currentColor']);
    expect(colors(one(27.5, 'over', 26), one(27.5, 'over', 27), one(27.5, 'over', 26), one(27.5, 'over', 28, 'won'))).toEqual(['currentColor', 'var(--neg)', 'currentColor']);
    expect(drawn(screen.getByRole('button'))).toBe('✓');
});

it('counts a long prop in boxes of five, with the count so far in the one being filled', () => {
    const boxes = (value: number | null, line = 29.5, status: GradedLeg['status'] = 'live') => {
        cleanup();
        render(<CardLegs gameId={GAME} bets={bets([slip('a', [leg('Wall Man', { value, status, leg: { ...leg('Wall Man').leg, stats: ['saves'], line } as GradedLeg['leg'] })])])} />);
        return [...screen.getByRole('button').querySelectorAll<HTMLElement>('[data-box]')].map(b => (b.classList.contains('bg-current') ? '■' : b.textContent || '□')).join(' ');
    };
    expect(boxes(null, 29.5, 'pending')).toBe('□ □ □ □ □ □');
    expect(boxes(1)).toBe('1 □ □ □ □ □');
    expect(boxes(5)).toBe('■ □ □ □ □ □');
    expect(boxes(6)).toBe('■ 6 □ □ □ □');
    expect(boxes(29)).toBe('■ ■ ■ ■ ■ 29');
    // The full count is still there to be read out, and no number is on show twice.
    expect(screen.getByRole('button').textContent).toBe('Wall Man30+ SV2929/30, Live');
    // The last box of a 28+ holds three.
    expect(boxes(27, 27.5)).toBe('■ ■ ■ ■ ■ 27');
    const widths = [...screen.getByRole('button').querySelectorAll<HTMLElement>('[data-box]')].map(b => parseFloat(b.style.width));
    expect(widths[5]).toBeLessThan(widths[4]);
    expect(boxes(30, 29.5, 'won')).toBe('');
});

it('draws a day total as rows of ten and one large dot that wins it', () => {
    const day = (value: number | null, status: GradedLeg['status']) => {
        const games = ['1', '2'].map(n => ({ gameId: n, date: '2026-12-28', away: 'SJS', home: 'WPG' }));
        const total = leg('', { leg: { kind: 'count', games, of: games.map(g => ({ gameId: g.gameId, tri: g.away })), stats: ['goals'], side: 'over', line: 50.5, label: '51+ away goals' }, value, status });
        return <DayBets bets={bets([slip('a', [total], { status })])} />;
    };
    const { rerender } = render(day(null, 'pending'));
    const row = screen.getAllByRole('listitem')[1];
    const large = () => marks(row).filter(m => m.classList.contains('h-11'));
    expect(drawn(row)).toBe('○'.repeat(51));
    expect(large()).toEqual([marks(row)[50]]);

    rerender(day(14, 'live'));
    expect(drawn(row)).toBe('●'.repeat(14) + '○'.repeat(37));
    expect(row.textContent).toContain('14/51');
    Watch.look();
    expect(flashes.map(f => marks(row).indexOf(f.mark))).toEqual(Array.from({ length: 14 }, (_, i) => i));

    rerender(day(38, 'lost'));
    expect(drawn(row)).toBe('●'.repeat(38) + '○'.repeat(12) + '✕');
    rerender(day(53, 'won'));
    expect(drawn(row)).toBe('●'.repeat(50) + '✓');
});
