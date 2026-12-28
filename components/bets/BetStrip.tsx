'use client';

import { useId, useState } from 'react';
import type { GameBet } from '@/hooks/useBets';
import { legName, marketLabel, money, progress } from '@/lib/bets/format';
import type { GradedLeg, GradedSlip, Status } from '@/lib/bets/types';
import { fmtOdds, lastName } from '@/lib/matchup/format';
import { Crest } from '@/components/ui/crest';
import { cn } from '@/lib/utils';

const TONE: Record<Status, string> = {
    pending: 'text-fg-3',
    live: 'text-brand',
    won: 'text-pos',
    lost: 'text-neg',
    push: 'text-fg-3',
    void: 'text-fg-3',
};

const PIP: Record<Status, string> = {
    pending: 'border border-line-strong',
    live: 'border border-brand bg-brand/30',
    won: 'bg-pos',
    lost: 'bg-neg',
    push: 'bg-mute',
    void: 'bg-mute',
};

const WORD: Record<Status, string> = { pending: 'not started', live: 'live', won: 'won', lost: 'lost', push: 'push', void: 'void' };

/** The leg's count on the right: "1/1 ✓", "0/1 ✕", "Void"; its price before puck drop. */
function Count({ g, className }: { g: GradedLeg; className?: string }) {
    const mark = g.status === 'won' ? ' ✓' : g.status === 'lost' ? ' ✕' : '';
    const text = g.status === 'void' || g.status === 'push' ? WORD[g.status] : progress(g);
    return (
        <span className={cn('shrink-0 font-bold uppercase tabular-nums', TONE[g.status], className)}>
            {text ?? fmtOdds(g.leg.odds)}
            <span aria-hidden="true">{mark}</span>
            <span className="sr-only">, {WORD[g.status]}</span>
        </span>
    );
}

function Row({ g, away }: { g: GradedLeg; away?: boolean }) {
    const { leg } = g;
    return (
        <span className="flex min-w-0 items-center gap-2 text-body">
            {leg.kind === 'total' ? null : <Crest tri={leg.tri} size={28} className="h-7 w-7 drop-shadow-none" />}
            <span className={cn('min-w-0 truncate font-bold', away ? 'text-fg-2' : 'text-fg-1')}>{legName(leg)}</span>
            <span className="shrink-0 text-caption text-fg-3">{marketLabel(leg)}</span>
            <Count g={g} className="ml-auto pl-2" />
        </span>
    );
}

function slipLine(slip: GradedSlip): string {
    if (slip.status === 'won') return `Won ${money(slip.toWin)}`;
    if (slip.status === 'lost') return `Lost ${money(slip.stake)}`;
    if (slip.status === 'push') return 'Refund';
    return `${money(slip.stake)} to win ${money(slip.toWin)}`;
}

/** A slip's legs on this game, then one line for the whole slip, which opens its legs on other games. */
function Bet({ slip, here }: { slip: GradedSlip; here: GameBet[] }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    const others = slip.legs.filter(l => !here.some(h => h.leg === l.leg));
    const won = slip.legs.filter(l => l.status === 'won').length;
    const summary = (
        <>
            {slip.legs.length > 1 ? (
                <>
                    <span aria-hidden="true" className="flex gap-1">
                        {slip.legs.map((l, i) => (
                            <span key={i} className={cn('h-2 w-4 rounded-[2px]', PIP[l.status])} />
                        ))}
                    </span>
                    <span className="tabular-nums">
                        {won}/{slip.legs.length}
                        <span className="sr-only"> legs won</span>
                    </span>
                </>
            ) : null}
            {others.length ? (
                <>
                    <span className="sr-only">, {open ? 'hide' : 'show'} the other legs</span>
                    <svg aria-hidden="true" viewBox="0 0 16 16" className={cn('h-3 w-3 transition-transform', open && 'rotate-180')}>
                        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </>
            ) : null}
            <span className={cn('ml-auto tabular-nums', slip.status === 'won' ? 'font-bold text-pos' : slip.status === 'lost' ? 'text-neg' : 'text-fg-2')}>{slipLine(slip)}</span>
        </>
    );
    const line = 'flex min-h-6 items-center gap-2 text-caption text-fg-3';
    return (
        <li className="flex flex-col gap-1.5">
            {here.map((g, i) => (
                <Row key={i} g={g} />
            ))}
            {others.length ? (
                <>
                    <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={id}
                        onClick={() => setOpen(o => !o)}
                        className={cn(line, 'relative z-10 rounded-chip hover:text-fg-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand coarse:min-h-11')}
                    >
                        {summary}
                    </button>
                    <span id={id} hidden={!open} className={open ? 'flex flex-col gap-1.5' : undefined}>
                        {others.map((l, i) => (
                            <Row key={i} g={l} away />
                        ))}
                    </span>
                </>
            ) : (
                <span className={line}>{summary}</span>
            )}
        </li>
    );
}

/** The owner's bets on this game, at the foot of its card. */
export function BetStrip({ bets }: { bets: GameBet[] }) {
    const slips = [...new Set(bets.map(b => b.slip))];
    return (
        <ul aria-label="My bets" className="flex flex-col gap-2.5 border-t border-dashed border-line pt-2.5">
            {slips.map(s => (
                <Bet key={s.id} slip={s} here={bets.filter(b => b.slip === s)} />
            ))}
        </ul>
    );
}

/** The desktop rail's version: one inert line a leg, since the rail row is itself a button. */
export function BetLines({ bets }: { bets: GameBet[] }) {
    return (
        <span className="flex flex-col gap-0.5 border-t border-dashed border-line pt-1.5">
            {bets.map((b, i) => (
                <span key={`${b.slip.id}-${i}`} className="flex min-w-0 items-baseline gap-1.5 text-caption">
                    <span className="min-w-0 truncate font-bold text-fg-1">{b.leg.kind === 'player' ? lastName(b.leg.name) : legName(b.leg)}</span>
                    <span className="shrink-0 text-micro text-fg-3">{marketLabel(b.leg)}</span>
                    <Count g={b} className="ml-auto" />
                </span>
            ))}
        </span>
    );
}
