import type { ReactNode } from 'react';
import { dots, legName, legTeam, marketLabel, played, progress } from '@/lib/bets/format';
import type { GradedLeg, Status } from '@/lib/bets/types';
import type { LiveGame } from '@/lib/matchup/lifecycle';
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

const WORD: Record<Status, string> = { pending: 'Open', live: 'Live', won: 'Won', lost: 'Lost', push: 'Push', void: 'Void' };

/** More than this is a bar with its count (28+ saves). */
const MAX_DOTS = 8;

/** One dot of something needed: hollow until it is there. A new one pops in, and glows while the game is live. */
export function Dot({ on, status, small }: { on: boolean; status: Status; small?: boolean }) {
    return (
        <span
            className={cn(
                'block shrink-0 rounded-full',
                small ? 'h-2 w-2 border' : 'h-3 w-3 border-[1.5px]',
                on ? 'border-current bg-current motion-safe:animate-in motion-safe:zoom-in-0 motion-safe:duration-500' : status === 'lost' ? 'border-current' : 'border-fg-3',
                on && status === 'live' && 'shadow-[0_0_8px_currentColor]',
            )}
        />
    );
}

/** How the leg stands: ●●○○ of four shots, "Up 1 ●" for a moneyline, "17/28" and a bar for a long count. */
export function Standing({ g, small }: { g: GradedLeg; small?: boolean }) {
    const { leg, status } = g;
    const d = dots(g);
    const long = !!d && d.need > MAX_DOTS;
    const count = progress(g);
    const text = !d ? WORD[status] : long || (leg.kind === 'count' && leg.minus?.length) ? count : null;
    // An under fills up toward losing, so its dots are plain rather than in the colour of progress.
    const under = status === 'live' && leg.kind === 'count' && leg.side === 'under';
    return (
        <span className={cn('ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap pl-1 text-caption font-bold tabular-nums', under ? 'text-fg-1' : TONE[status])}>
            {text ? <span>{text}</span> : null}
            {d ? (
                <span aria-hidden="true" className={cn('flex items-center', small ? 'gap-[3px]' : 'gap-1')}>
                    {long ? (
                        <span className={cn('block h-1.5 overflow-hidden rounded-full bg-surface-3', small ? 'w-10' : 'w-16')}>
                            <span className="block h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${(d.have / d.need) * 100}%` }} />
                        </span>
                    ) : (
                        Array.from({ length: d.need }, (_, i) => <Dot key={i} on={i < d.have} status={status} small={small} />)
                    )}
                </span>
            ) : null}
            {status === 'won' || status === 'lost' ? <span aria-hidden="true">{status === 'won' ? '✓' : '✕'}</span> : null}
            <span className="sr-only">{[text ? null : count, text === WORD[status] ? null : WORD[status]].filter(Boolean).join(', ')}</span>
        </span>
    );
}

export const isOn = (game?: LiveGame) => game?.state === 'LIVE' || game?.state === 'CRIT';

/** The game as a thin line in three periods, filled up to its clock; overtime adds a short fourth. */
export function GameLine({ game, className }: { game?: LiveGame; className?: string }) {
    return (
        <span aria-hidden="true" className={cn('flex h-[3px] gap-[3px]', className)}>
            {(game ? played(game) : [0, 0, 0]).map((done, i) => (
                <span key={i} className={cn('overflow-hidden rounded-full bg-surface-3', i < 3 ? 'flex-1' : 'w-1/12')}>
                    <span className="block h-full bg-fg-2 transition-[width] duration-1000" style={{ width: `${done * 100}%` }} />
                </span>
            ))}
        </span>
    );
}

/** The team it is on, or both teams of a bet on the whole game. */
function Crests({ g: { leg } }: { g: GradedLeg }) {
    const tri = legTeam(leg);
    if (tri) return <Crest tri={tri} size={32} className="h-8 w-8 drop-shadow-none" />;
    const game = leg.games.length === 1 ? leg.games[0] : null;
    return (
        <span aria-hidden="true" className="relative h-8 w-8 shrink-0">
            {game ? (
                <>
                    <Crest tri={game.away} size={20} className="absolute left-0 top-0 h-5 w-5 drop-shadow-none" />
                    <Crest tri={game.home} size={20} className="absolute bottom-0 right-0 h-5 w-5 drop-shadow-none" />
                </>
            ) : null}
        </span>
    );
}

/** One leg: crest, who, the market, and its dots. `children` is a second line under the name. */
export function LegRow({ g, children }: { g: GradedLeg; children?: ReactNode }) {
    const { leg } = g;
    const name = legName(leg);
    const market = marketLabel(leg);
    return (
        <span className="flex min-w-0 items-center gap-2">
            <Crests g={g} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex min-w-0 items-center gap-2 text-body">
                    <span title={name} className={cn('min-w-0 font-bold text-fg-1', leg.kind !== 'manual' && 'max-w-[65%] shrink-0 truncate')}>
                        {name}
                    </span>
                    {market ? (
                        <span title={market} className="min-w-0 truncate text-caption text-fg-3">
                            {market}
                        </span>
                    ) : null}
                    <Standing g={g} />
                </span>
                {children}
            </span>
        </span>
    );
}
