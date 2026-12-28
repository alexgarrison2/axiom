import { useId } from 'react';
import { money, overTarget } from '@/lib/bets/format';
import type { GradedLeg, GradedSlip, Status } from '@/lib/bets/types';
import { dateFormatter } from '@/lib/format/time';
import { fmtClock, fmtOdds } from '@/lib/matchup/format';
import { liveClock, type LiveMap } from '@/lib/matchup/lifecycle';
import { cn } from '@/lib/utils';
import { LegRow } from './legs';

const ORDER: Record<Status, number> = { live: 0, pending: 1, won: 2, lost: 3, push: 4, void: 4 };

const TRACK: Record<Status, string> = {
    pending: 'bg-surface-3',
    live: 'bg-brand/25',
    won: 'bg-pos',
    lost: 'bg-neg',
    push: 'bg-mute',
    void: 'bg-mute',
};

/** How far a live leg is toward its number: 2 of 4 shots is half. */
function reached({ leg, status, value }: GradedLeg): number {
    if (status !== 'live' || value == null || leg.kind !== 'count' || leg.side !== 'over' || leg.minus?.length) return 0;
    return Math.min(1, Math.max(0, value / overTarget(leg.line)));
}

/** Beside an open leg: the clock of its game, or its puck drop ("Tue 6:00 PM" on another day). */
function when({ leg, status, startsAt }: GradedLeg, live: LiveMap, date: string): string | null {
    if (status !== 'live' && status !== 'pending') return null;
    const game = leg.games.length === 1 ? live[leg.games[0].gameId] : undefined;
    if (game?.state === 'LIVE' || game?.state === 'CRIT') return liveClock(game);
    if (status === 'live' || !startsAt) return null;
    const day = leg.games.some(g => g.date === date) ? '' : `${dateFormatter('en-US', { weekday: 'short' }).format(new Date(startsAt))} `;
    return `${day}${fmtClock(startsAt)}`;
}

function title(slip: GradedSlip): string {
    return slip.legs.length === 1 ? 'Single' : `${slip.legs.length}-leg parlay`;
}

function Result({ slip }: { slip: GradedSlip }) {
    const win = slip.toWin == null ? null : money(slip.toWin);
    if (slip.status === 'won') return <span className="font-bold text-pos">Won{win ? ` ${win}` : ''}</span>;
    if (slip.status === 'lost') return <span className="text-neg">Lost {money(slip.stake)}</span>;
    if (slip.status === 'push') return <span className="text-fg-3">Refund {money(slip.stake)}</span>;
    return (
        <span className="text-fg-2">
            {money(slip.stake)} to win <b className="font-bold text-fg-1">{win ?? 'less'}</b>
        </span>
    );
}

function Slip({ slip, live, date }: { slip: GradedSlip; live: LiveMap; date: string }) {
    const won = slip.legs.filter(l => l.status === 'won').length;
    return (
        <li className="flex break-inside-avoid flex-col gap-2 border-t border-dashed border-line pb-4 pt-3">
            <div className="flex flex-wrap items-baseline gap-x-2 text-caption tabular-nums">
                <h3 className="text-body font-bold text-fg-1">{title(slip)}</h3>
                <span className="text-fg-3">{fmtOdds(slip.odds)}</span>
                <span className="ml-auto">
                    <Result slip={slip} />
                </span>
            </div>
            <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex flex-1 gap-1">
                    {slip.legs.map((l, i) => (
                        <span key={i} className={cn('h-1.5 flex-1 overflow-hidden rounded-[2px]', TRACK[l.status])}>
                            <span className="block h-full bg-brand transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${reached(l) * 100}%` }} />
                        </span>
                    ))}
                </span>
                <span className="text-micro tabular-nums text-fg-3">
                    {won}/{slip.legs.length}
                    <span className="sr-only"> legs won</span>
                </span>
            </div>
            <ul className="flex flex-col gap-1.5">
                {slip.legs.map((l, i) => (
                    <li key={i} className="min-w-0">
                        <LegRow g={l} when={when(l, live, date)} />
                    </li>
                ))}
            </ul>
        </li>
    );
}

function Total({ label, children, className }: { label: string; children: string; className?: string }) {
    return (
        <div className="flex items-baseline gap-1.5">
            <dt className="label">{label}</dt>
            <dd className={cn('text-body font-bold tabular-nums text-fg-1', className)}>{children}</dd>
        </div>
    );
}

/** Every bet of the day in one card under the games: open slips first, each with all its legs. */
export function DayBets({ slips, live, date }: { slips: GradedSlip[]; live: LiveMap; date: string }) {
    const id = useId();
    const open = slips.filter(s => s.status === 'live' || s.status === 'pending');
    const won = slips.filter(s => s.status === 'won');
    const lost = slips.filter(s => s.status === 'lost');
    const sum = (list: GradedSlip[], of: (s: GradedSlip) => number) => list.reduce((t, s) => t + of(s), 0);
    const net = sum(won, s => s.toWin ?? 0) - sum(lost, s => s.stake);
    return (
        <section aria-labelledby={id} className="panel px-3 pt-3 md:px-4">
            <div className="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <h2 id={id} className="heading-section">
                    My bets
                </h2>
                <dl className="ml-auto flex flex-wrap items-baseline gap-x-5 gap-y-1">
                    <Total label="Staked">{money(sum(slips, s => s.stake))}</Total>
                    {open.length ? <Total label="To win">{money(sum(open, s => s.toWin ?? 0))}</Total> : null}
                    {won.length || lost.length ? (
                        <Total label="Net" className={net > 0 ? 'text-pos' : net < 0 ? 'text-neg' : undefined}>
                            {`${net > 0 ? '+' : ''}${money(net).replace('-', '−')}`}
                        </Total>
                    ) : null}
                </dl>
            </div>
            <ul className="gap-x-8 md:columns-2 xl:columns-3">
                {[...slips]
                    .sort((a, b) => ORDER[a.status] - ORDER[b.status])
                    .map(s => (
                        <Slip key={s.id} slip={s} live={live} date={date} />
                    ))}
            </ul>
        </section>
    );
}
