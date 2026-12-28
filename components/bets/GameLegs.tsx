import { useId, useState } from 'react';
import type { Bets } from '@/hooks/useBets';
import { entries, likeliest } from '@/lib/bets/order';
import { lastName } from '@/lib/matchup/format';
import { cn } from '@/lib/utils';
import { Slip } from './Slip';
import { EntryRow, GameLine, Picks, isOn } from './legs';

/**
 * The owner's bets on one game, at the foot of its card, under the game's own
 * line while it is on: a player once, however many slips he is on. On a wide
 * card each team's are on its side. A tap on one opens the rest of its slips.
 */
export function CardLegs({ gameId, bets }: { gameId: string; bets: Bets }) {
    const [open, setOpen] = useState<string | null>(null);
    const id = useId();
    const placed = bets.byGame.get(gameId) ?? [];
    const home = placed[0]?.g.leg.games.find(g => g.gameId === gameId)?.home;
    const on = isOn(bets.games[gameId]);
    return (
        <div className={cn('flex flex-col gap-1.5', !on && 'border-t border-dashed border-line pt-1.5')}>
            {on ? <GameLine game={bets.games[gameId]} /> : null}
            {/* Above the card's own tap area, which covers the whole summary. */}
            <ul aria-label="My bets" className="relative z-10 grid grid-flow-row-dense items-start gap-x-8 [@container(min-width:40rem)]:grid-cols-2">
                {entries(placed).map(e => (
                    <li key={e.key} className={cn('min-w-0', e.tri && (e.tri === home ? '[@container(min-width:40rem)]:col-start-2' : '[@container(min-width:40rem)]:col-start-1'))}>
                        <button
                            type="button"
                            aria-expanded={open === e.key}
                            aria-controls={open === e.key ? id : undefined}
                            onClick={() => setOpen(open === e.key ? null : e.key)}
                            className="block w-full rounded-control py-1 text-left"
                        >
                            <EntryRow entry={e} />
                        </button>
                        {open === e.key ? (
                            <ul id={id} className="mb-1.5 mt-0.5 rounded-control bg-surface-2 px-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 [&>li:first-child]:border-t-0">
                                {likeliest(e.slips, bets.games).map(s => (
                                    <Slip key={s.id} slip={s} games={bets.games} date={bets.date} from={{ gameId, entry: e }} />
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
            {entries(bets.byGame.get(gameId) ?? []).map(e => {
                const { leg } = e.picks[0].legs[0];
                const one = leg.kind === 'count' && leg.of.length === 1 && leg.of[0].name;
                return <Picks key={e.key} name={one ? lastName(one) : e.name} picks={e.picks} small className="gap-x-1.5 text-caption" />;
            })}
        </span>
    );
}
