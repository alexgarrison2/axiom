import { useId } from 'react';
import type { Bets } from '@/hooks/useBets';
import { money } from '@/lib/bets/format';
import type { GradedSlip, Status } from '@/lib/bets/types';
import { cn } from '@/lib/utils';
import { Slip, isOpen } from './Slip';

const ORDER: Record<Status, number> = { live: 0, pending: 1, won: 2, lost: 3, push: 4, void: 4 };

const legsLeft = (s: GradedSlip) => s.legs.filter(isOpen).length;

function Total({ label, children, className }: { label: string; children: string; className?: string }) {
    return (
        <div className="flex items-baseline gap-1.5">
            <dt className="label">{label}</dt>
            <dd className={cn('text-body font-bold tabular-nums text-fg-1', className)}>{children}</dd>
        </div>
    );
}

/** Every bet of the day in one card under the games, each with all its legs: open slips first, the closest to cashing on top. */
export function DayBets({ bets: { slips, games, date } }: { bets: Bets }) {
    const id = useId();
    const open = slips.filter(isOpen);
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
                    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || legsLeft(a) - legsLeft(b))
                    .map(s => (
                        <Slip key={s.id} slip={s} games={games} date={date} />
                    ))}
            </ul>
        </section>
    );
}
