import { useId, useState } from 'react';
import type { Bets } from '@/hooks/useBets';
import { entries, type Entry } from '@/lib/bets/order';
import { lastName } from '@/lib/matchup/format';
import { cn } from '@/lib/utils';
import { Fold } from '@/components/ui/fold';
import { Slip } from './Slip';
import { EntryRow, GameLine, Picks, isOn } from './legs';

/**
 * One player's bets on the game. A tap opens the rest of his slips right under
 * him; he stays pinned while they scroll by, so another tap shuts them from
 * anywhere. Other players' slips are left as they are, so no row ever moves
 * from under the finger.
 */
function Player({ entry, gameId, bets, className }: { entry: Entry; gameId: string; bets: Bets; className?: string }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <li className={cn('-mx-2 min-w-0 rounded-control transition-colors duration-200', open && 'bg-surface-2', className)}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
                className={cn('sticky top-[var(--appbar-end)] z-[1] block w-full rounded-control px-2 py-1 text-left', open && 'bg-surface-2')}
            >
                <EntryRow entry={entry} />
            </button>
            <Fold id={id} open={open}>
                <ul className="px-2">
                    {entry.slips.map(s => (
                        <Slip key={s.id} slip={s} games={bets.games} date={bets.date} from={{ gameId, entry }} />
                    ))}
                </ul>
            </Fold>
        </li>
    );
}

/**
 * The owner's bets on one game, at the foot of its card, under the game's own
 * line while it is on: a player once, however many slips he is on. On a wide
 * card each team's are on its side.
 */
export function CardLegs({ gameId, bets }: { gameId: string; bets: Bets }) {
    const placed = bets.byGame.get(gameId) ?? [];
    const home = placed[0]?.g.leg.games.find(g => g.gameId === gameId)?.home;
    const game = bets.games[gameId];
    return (
        <div className={cn('flex flex-col gap-1.5', !isOn(game) && 'border-t border-dashed border-line pt-1.5')}>
            {isOn(game) ? <GameLine game={game} /> : null}
            {/* Above the card's own tap area, which covers the whole summary. */}
            <ul aria-label="My bets" className="relative z-10 grid grid-flow-row-dense items-start gap-x-8 [@container(min-width:40rem)]:grid-cols-2">
                {entries(placed).map(e => (
                    <Player key={e.key} entry={e} gameId={gameId} bets={bets} className={e.tri ? (e.tri === home ? '[@container(min-width:40rem)]:col-start-2' : '[@container(min-width:40rem)]:col-start-1') : undefined} />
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
