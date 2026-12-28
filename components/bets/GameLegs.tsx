import { useId, useState } from 'react';
import type { Bets, Placed } from '@/hooks/useBets';
import { legKey, legName, marketLabel } from '@/lib/bets/format';
import type { GradedSlip } from '@/lib/bets/types';
import { lastName } from '@/lib/matchup/format';
import { cn } from '@/lib/utils';
import { Slip } from './Slip';
import { GameLine, LegRow, Standing, isOn } from './legs';

/** The same pick on two slips is one row on the game. */
function picks(placed: Placed[]) {
    const rows = new Map<string, Placed & { slips: GradedSlip[] }>();
    for (const p of placed) {
        const key = legKey(p.g.leg);
        rows.set(key, { ...p, slips: [...(rows.get(key)?.slips ?? []), p.slip] });
    }
    return [...rows];
}

/**
 * The owner's legs on one game, at the foot of its card, under the game's own
 * line while it is on. A tap on a leg opens the rest of its slip below it.
 */
export function CardLegs({ gameId, bets }: { gameId: string; bets: Bets }) {
    const [open, setOpen] = useState<string | null>(null);
    const id = useId();
    const on = isOn(bets.games[gameId]);
    return (
        <div className={cn('flex flex-col gap-1.5', !on && 'border-t border-dashed border-line pt-1.5')}>
            {on ? <GameLine game={bets.games[gameId]} /> : null}
            {/* Above the card's own tap area, which covers the whole summary. */}
            <ul aria-label="My bets" className="relative z-10 grid items-start gap-x-8 [@container(min-width:40rem)]:grid-cols-2">
                {picks(bets.byGame.get(gameId) ?? []).map(([key, { g, slips }]) => (
                    <li key={key} className="min-w-0">
                        <button type="button" aria-expanded={open === key} aria-controls={open === key ? id : undefined} onClick={() => setOpen(open === key ? null : key)} className="block w-full rounded-control py-1 text-left">
                            <LegRow g={g} />
                        </button>
                        {open === key ? (
                            <ul id={id} className="mb-1.5 mt-0.5 rounded-control bg-surface-2 px-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 [&>li:first-child]:border-t-0">
                                {slips.map(s => (
                                    <Slip key={s.id} slip={s} games={bets.games} date={bets.date} except={g} />
                                ))}
                            </ul>
                        ) : null}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The desktop rail's version: inert text, since the rail row is itself a button. */
export function RailLegs({ gameId, bets }: { gameId: string; bets: Bets }) {
    return (
        <span className="flex flex-col gap-1 border-t border-dashed border-line pt-1.5">
            {picks(bets.byGame.get(gameId) ?? []).map(([key, { g }]) => {
                const one = g.leg.kind === 'count' && g.leg.of.length === 1 && g.leg.of[0].name;
                return (
                    <span key={key} className="flex min-w-0 items-center gap-1.5 text-caption">
                        <span className="min-w-0 truncate font-bold text-fg-1">{one ? lastName(one) : legName(g.leg)}</span>
                        <span className="min-w-0 truncate text-micro text-fg-3">{marketLabel(g.leg)}</span>
                        <Standing g={g} small />
                    </span>
                );
            })}
        </span>
    );
}
