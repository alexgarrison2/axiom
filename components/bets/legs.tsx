import { legName, legTeam, marketLabel, progress } from '@/lib/bets/format';
import type { GradedLeg, Status } from '@/lib/bets/types';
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

const WORD: Record<Status, string> = { pending: 'Open', live: 'Live', won: 'Won', lost: 'Lost', push: 'Push', void: 'Void' };

/** How the leg stands: "0/1", "1/1 ✓", "Void"; its price, if the slip shows one, before it starts. */
function Count({ g, className }: { g: GradedLeg; className?: string }) {
    const { status } = g;
    const word = WORD[status];
    const text = status === 'pending' ? fmtOdds(g.leg.odds) : status === 'push' || status === 'void' ? word : (progress(g) ?? word);
    return (
        <span className={cn('shrink-0 whitespace-nowrap font-bold tabular-nums', TONE[status], className)}>
            {text}
            {status === 'won' || status === 'lost' ? <span aria-hidden="true">{status === 'won' ? ' ✓' : ' ✕'}</span> : null}
            {text === word ? null : <span className="sr-only"> {word.toLowerCase()}</span>}
        </span>
    );
}

/** One leg: crest, who, the market, and how it stands. `when` (the day card only) is its start time, then the game's clock. */
export function LegRow({ g, when }: { g: GradedLeg; when?: string | null }) {
    const { leg } = g;
    const tri = legTeam(leg);
    const name = legName(leg);
    const market = marketLabel(leg);
    return (
        <span className="flex min-w-0 items-center gap-2 text-body">
            {tri ? <Crest tri={tri} size={28} className="h-7 w-7 drop-shadow-none" /> : <span aria-hidden="true" className="h-7 w-7 shrink-0" />}
            <span title={name} className={cn('min-w-0 font-bold text-fg-1', leg.kind !== 'manual' && 'max-w-[65%] shrink-0 truncate')}>
                {name}
            </span>
            {market ? (
                <span title={market} className="min-w-0 truncate text-caption text-fg-3">
                    {market}
                </span>
            ) : null}
            <span className="ml-auto flex shrink-0 items-baseline gap-2 pl-1">
                {when ? <span className="text-micro tabular-nums text-fg-3">{when}</span> : null}
                {when && g.status === 'pending' ? null : <Count g={g} />}
            </span>
        </span>
    );
}

/** The same pick on two slips is one row on the game. */
function distinct(legs: GradedLeg[]): GradedLeg[] {
    return [...new Map(legs.map(l => [`${legName(l.leg)}|${marketLabel(l.leg)}`, l])).values()];
}

/** The owner's legs on this game, at the foot of its card. */
export function CardLegs({ legs }: { legs: GradedLeg[] }) {
    return (
        <ul aria-label="My bets" className="grid gap-x-8 gap-y-1.5 border-t border-dashed border-line pt-2.5 [@container(min-width:40rem)]:grid-cols-2">
            {distinct(legs).map((l, i) => (
                <li key={i} className="min-w-0">
                    <LegRow g={l} />
                </li>
            ))}
        </ul>
    );
}

/** The desktop rail's version: inert text, since the rail row is itself a button. */
export function RailLegs({ legs }: { legs: GradedLeg[] }) {
    return (
        <span className="flex flex-col gap-0.5 border-t border-dashed border-line pt-1.5">
            {distinct(legs).map((l, i) => {
                const one = l.leg.kind === 'count' && l.leg.of.length === 1 && l.leg.of[0].name;
                return (
                    <span key={i} className="flex min-w-0 items-baseline gap-1.5 text-caption">
                        <span className="min-w-0 truncate font-bold text-fg-1">{one ? lastName(one) : legName(l.leg)}</span>
                        <span className="min-w-0 truncate text-micro text-fg-3">{marketLabel(l.leg)}</span>
                        <Count g={l} className="ml-auto" />
                    </span>
                );
            })}
        </span>
    );
}
