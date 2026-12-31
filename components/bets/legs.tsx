import { Check, X } from 'lucide-react';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { dots, legTeam, played, progress, rink, scoreOf } from '@/lib/bets/format';
import { isDayTotal, isOpen, type Entry, type Pick } from '@/lib/bets/order';
import type { GradedLeg, Leg, Status } from '@/lib/bets/types';
import type { LiveGame } from '@/lib/matchup/lifecycle';
import { Crest } from '@/components/ui/crest';
import { clearOfBars, prefersReducedMotion } from '@/lib/scroll';
import { cn } from '@/lib/utils';

export const TONE: Record<Status, string> = {
    pending: 'text-fg-3',
    live: 'text-brand',
    won: 'text-pos',
    lost: 'text-neg',
    push: 'text-fg-3',
    void: 'text-fg-3',
};

const WORD: Record<Status, string> = { pending: 'Open', live: 'Live', won: 'Won', lost: 'Lost', push: 'Push', void: 'Void' };

/** More than this is boxes of five (30+ saves). */
const MAX_DOTS = 8;
const PER_BOX = 5;
/** More than this many boxes is a bar with its count. */
const MAX_BOXES = 10;
/** A day total up to this has every dot, in rows of ten under its name. */
const MAX_GRID = 100;

/** Each size of dot, and of the verdict in it. */
const SIZE = {
    small: ['h-2.5 w-2.5 border', 'h-[7px] w-[7px]'],
    row: ['h-3.5 w-3.5 border-[1.5px]', 'h-2.5 w-2.5'],
    grid: ['h-4 w-4 border-[1.5px]', 'h-2.5 w-2.5'],
    final: ['h-11 w-11 border-[3px]', 'h-7 w-7'],
};

interface MarkProps {
    small?: boolean;
    /** It no longer matters: every slip it is on has lost. */
    dead?: boolean;
    /** Fewer is better, so one less is no bad news. */
    under?: boolean;
}

/** How a mark looks when a flash has it lit, and when it has it out. */
type Blink = (color: string) => [lit: Keyframe, out: Keyframe];
const DOT: Blink = color => [
    { backgroundColor: color, borderColor: color, boxShadow: `0 0 0 3px color-mix(in srgb, ${color} 35%, transparent), 0 0 12px ${color}` },
    { backgroundColor: 'transparent', borderColor: color, boxShadow: 'none' },
];
const TEXT: Blink = color => [
    { color, opacity: 1 },
    { color, opacity: 0.1 },
];

/**
 * Flashes a mark whose `level` changed, then leaves it as it now is: in its own
 * colour when it went up, in red when it went down (the scorers do take shots
 * back). It waits until the mark is on screen, so what changed further down the
 * page, or while the phone was put away, is seen too.
 */
function useFlash(level: number, { dead, under }: MarkProps, blink = DOT) {
    const ref = useRef<HTMLSpanElement>(null);
    const seen = useRef(level);
    useEffect(() => {
        const el = ref.current;
        if (!el || level === seen.current) return;
        const watch = new IntersectionObserver(
            entries => {
                if (!entries.some(e => e.isIntersecting)) return;
                watch.disconnect();
                const [lit, out] = blink(level < seen.current && !under ? 'var(--neg)' : 'currentColor');
                seen.current = level;
                if (dead || prefersReducedMotion()) return;
                el.animate([lit, out, lit, out, lit, out, { ...lit, offset: 0.85 }], 2600);
            },
            { rootMargin: clearOfBars() },
        );
        watch.observe(el);
        return () => watch.disconnect();
    }, [level, dead, under, blink]);
    return ref;
}

/**
 * One dot of something needed: hollow until it is there, in cyan while the game
 * is on and in gray before it starts. One that is there glows while it counts.
 * The dot that decides the leg (`last`) carries the verdict: ✓ once it is in,
 * ✕ when it never came.
 */
export function Dot({ on, status, last, small, size = small ? 'small' : 'row', dead, under }: MarkProps & { on: boolean; status: Status; last?: boolean; size?: keyof typeof SIZE }) {
    const Verdict = last && status === 'won' ? Check : last && status === 'lost' ? X : null;
    const ref = useFlash(Verdict === Check ? 2 : Verdict === X ? -1 : Number(on), { dead, under });
    return (
        <span
            ref={ref}
            className={cn(
                'grid shrink-0 place-items-center rounded-full border-current',
                SIZE[size][0],
                on && 'bg-current',
                on && status === 'live' && !dead && 'shadow-[0_0_8px_currentColor]',
            )}
        >
            {Verdict ? <Verdict strokeWidth={5} className={cn(SIZE[size][1], on && 'text-bg')} /> : null}
        </span>
    );
}

/**
 * A long count in boxes of five. A full one is filled; the one being filled is
 * hollow with the count so far in it, so 6 saves are a filled box and a "6".
 */
function Box({ index, have, need, status, ...mark }: MarkProps & { index: number; have: number; need: number; status: Status }) {
    const start = index * PER_BOX;
    const size = Math.min(PER_BOX, need - start);
    const level = Math.max(0, Math.min(size, Math.floor(have) - start));
    const full = level === size;
    return (
        <span
            ref={useFlash(level, mark, full ? DOT : TEXT)}
            data-box={full ? 'full' : level || 'empty'}
            className={cn(
                'grid shrink-0 place-items-center rounded-[3px] border-current text-micro leading-none',
                mark.small ? 'h-3.5 border' : 'h-4 border-[1.5px]',
                full && 'bg-current',
                full && status === 'live' && !mark.dead && 'shadow-[0_0_8px_currentColor]',
            )}
            // The last box of a 28+ holds three, so it is narrower.
            style={{ width: mark.small ? 10.5 + 1.5 * size : 9 + 2 * size }}
        >
            {level && !full ? start + level : null}
        </span>
    );
}

/** A count too long for boxes on its way to its mark. */
function Bar({ have, need, ...mark }: MarkProps & { have: number; need: number }) {
    return (
        <span className={cn('block h-1.5 overflow-hidden rounded-full bg-surface-3', mark.small ? 'w-10' : 'w-16')}>
            <span ref={useFlash(have, mark)} className="block h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${(have / need) * 100}%` }} />
        </span>
    );
}

/** Is a leg drawn as a grid under its row? */
function hasGrid(g: GradedLeg): boolean {
    const need = dots(g)?.need ?? 0;
    return isDayTotal(g.leg) && g.leg.kind === 'count' && g.leg.side === 'over' && need > MAX_DOTS && need <= MAX_GRID;
}

/** A day total, ten dots to a row, and the one that wins it large at the end. Its row has the count and says how it stands. */
function DotGrid({ g, dead: gone }: { g: GradedLeg; dead: boolean }) {
    const { status } = g;
    const { need, have } = dots(g)!;
    const dead = gone && isOpen(g);
    return (
        <span aria-hidden="true" className={cn('flex items-center gap-3 py-1', dead ? 'text-fg-3' : TONE[status])}>
            <span className="grid grid-cols-10 gap-[5px]">
                {Array.from({ length: need - 1 }, (_, i) => (
                    <Dot key={i} size="grid" on={i < have} status={status} dead={dead} />
                ))}
            </span>
            <Dot last size="final" on={have >= need} status={status} dead={dead} />
        </span>
    );
}

/**
 * A bet on the game's result, played out on a strip of ice. The score is the
 * puck: it slides a place toward a team's end with each goal of its lead, and
 * the ice past the line, where the bet cashes, is lit. So a moneyline is lit
 * from centre to one end, a -1.5 from two goals up, and a draw at centre ice.
 * `ends` puts the other team's crest at its end, for where no game card has it
 * above; the row starts with the crest of the team the bet is on.
 */
function Rink({ g, on, small, dead: gone, ends }: { g: GradedLeg; on: NonNullable<ReturnType<typeof rink>>; small?: boolean; dead?: boolean; ends?: boolean }) {
    const { status, leg, value, against } = g;
    const { reach, puck, wins, covers } = on;
    const dead = gone && isOpen(g);
    const settled = !isOpen(g);
    const Verdict = status === 'won' ? Check : status === 'lost' ? X : null;
    const solid = status === 'won' || (status === 'live' && covers);
    const ref = useFlash(status === 'won' ? 1000 : status === 'lost' ? -1 : (value ?? 0) + 2 * (against ?? 0), { dead }, TEXT);
    // The end places sit in from the boards, by half a puck with its verdict.
    const inset = small ? 21 : 23;
    const x = (place: number) => `calc(${inset}px + (100% - ${2 * inset}px) * ${(place + reach) / (2 * reach)})`;
    const [from, to] = [wins[0] === -reach ? '0%' : x(wins[0] - 0.5), wins[1] === reach ? '100%' : x(wins[1] + 0.5)];
    const { away, home } = leg.games[0];
    const own = legTeam(leg);
    const crest = (tri: string) => (ends && own && tri !== own ? <Crest tri={tri} size={20} className="h-5 w-5 drop-shadow-none" /> : null);
    return (
        <span className={cn('flex w-full items-center justify-end gap-1.5', dead ? 'text-fg-3' : TONE[status])}>
            {crest(away)}
            <span aria-hidden="true" data-rink={`${wins[0]} ${wins[1]}`} className={cn('relative block w-full rounded-full border border-line-strong bg-track', small ? 'h-[18px] min-w-[104px] max-w-[150px]' : 'h-6 min-w-[124px] max-w-[210px]')}>
                <span className="absolute inset-0 overflow-hidden rounded-full">
                    <span
                        className={cn('absolute inset-y-0 border-current bg-current transition-opacity duration-700', solid ? 'opacity-40' : settled ? 'opacity-10' : 'opacity-20')}
                        style={{ left: from, right: `calc(100% - ${to})` }}
                    />
                    {/* Centre ice: the red line and its circle. */}
                    <span className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-neg/60" />
                    <span className={cn('absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neg/40', small ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]')} />
                    {/* The line to get past. */}
                    {[from, to].map(at => (at.endsWith('%') ? null : <span key={at} className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-current" style={{ left: at }} />))}
                    {Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach).map(place =>
                        place ? <span key={place} className="absolute top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg-3/70" style={{ left: x(place) }} /> : null,
                    )}
                </span>
                <span
                    ref={ref}
                    data-puck={puck}
                    className={cn(
                        'absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-current transition-[left] duration-1000 ease-[cubic-bezier(.3,1.35,.5,1)] motion-reduce:transition-none',
                        small ? 'h-[18px] min-w-[18px] border' : 'h-6 min-w-6 border-[1.5px]',
                        solid ? 'bg-current' : 'bg-bg',
                        solid && status === 'live' && !dead && 'shadow-[0_0_12px_currentColor]',
                    )}
                    style={{ left: x(puck) }}
                >
                    {value == null ? null : (
                        <span className={cn('flex items-center gap-0.5 px-1.5 leading-none', small && 'px-1 text-micro leading-none', solid && 'text-bg')}>
                            {scoreOf(g)?.score}
                            {Verdict ? <Verdict strokeWidth={5} className="h-2.5 w-2.5" /> : null}
                        </span>
                    )}
                </span>
            </span>
            {crest(home)}
            <span className="sr-only">{[progress(g), WORD[status]].filter(Boolean).join(', ')}</span>
        </span>
    );
}

/** A team bet's score. A goal blinks, in red when it comes off the board again. */
function Score({ g, ...mark }: MarkProps & { g: GradedLeg }) {
    const { away, home, score } = scoreOf(g) ?? {};
    const ref = useFlash((g.value ?? 0) + 2 * (g.against ?? 0), mark, TEXT);
    const team = 'font-normal text-fg-3';
    return (
        <span>
            {away ? <span className={team}>{away} </span> : null}
            <span ref={ref} className="text-body leading-none">
                {score}
            </span>
            {home ? <span className={team}> {home}</span> : null}
        </span>
    );
}

/** One leg's dots, after the first `from` that a lower mark has already shown. */
function Dots({ g, from, small, dead, score }: { g: GradedLeg; from: number; small?: boolean; dead?: boolean; score?: boolean }) {
    const { leg, status } = g;
    const d = dots(g);
    const count = progress(g);
    const settled = status === 'won' || status === 'lost';
    const long = !!d && d.need > MAX_DOTS;
    const boxes = long && !settled && d.need <= MAX_BOXES * PER_BOX ? Math.ceil(d.need / PER_BOX) : 0;
    // Once it is in, the dot says it all; a long count that fell short still gives its number.
    const text = !d ? WORD[status] : long && !boxes && status !== 'won' ? count : null;
    const scored = score && d && !settled && scoreOf(g) !== null;
    // An under fills up toward losing, so its dots are plain rather than in the colour of progress.
    const under = status === 'live' && leg.kind === 'count' && leg.side === 'under';
    const mark = { small, under, dead: dead && isOpen(g) };
    return (
        <span className={cn('flex items-center gap-1.5', mark.dead ? 'text-fg-3' : under ? 'text-fg-1' : TONE[status])}>
            {scored ? <Score g={g} {...mark} /> : text ? <span>{text}</span> : null}
            {d && !hasGrid(g) ? (
                <span aria-hidden="true" className={cn('flex items-center', small || boxes ? 'gap-[3px]' : 'gap-1')}>
                    {long ? (
                        <>
                            {boxes || settled ? null : <Bar have={d.have} need={d.need} {...mark} />}
                            {Array.from({ length: boxes }, (_, i) => (
                                <Box key={i} index={i} have={d.have} need={d.need} status={status} {...mark} />
                            ))}
                            {/* Here from the start, so its verdict is a change to flash for. */}
                            <span className={settled ? 'flex' : 'hidden'}>
                                <Dot last on={status === 'won'} status={status} {...mark} />
                            </span>
                        </>
                    ) : (
                        Array.from({ length: d.need - from }, (_, i) => <Dot key={i} last={from + i === d.need - 1} on={from + i < d.have} status={status} {...mark} />)
                    )}
                </span>
            ) : null}
            <span className="sr-only">{[text || scored ? null : count, text === WORD[status] ? null : WORD[status]].filter(Boolean).join(', ')}</span>
        </span>
    );
}

/**
 * How a pick stands: a dot for each thing it needs, the last one with a ✓ when
 * it cashes. A stat bet at two marks is one run of dots with a ✓ in the 2nd
 * and the 3rd for 2+ and 3+ shots. A long count is boxes of five, or the count
 * alone where the dots are in a grid below (EntryRow). A bet on the game's
 * result is a puck on the ice. `score` says no game card is right above, so a
 * team bet shows whose score it is.
 */
export function Standing({ pick: { legs, dead }, small, score }: { pick: Pick; small?: boolean; score?: boolean }) {
    const top = legs[legs.length - 1];
    // A long count shows one mark at a time: the next one to reach.
    const ice = rink(top);
    const shown = (dots(top)?.need ?? 0) > MAX_DOTS ? [legs.find(isOpen) ?? top] : dots(top) ? legs : [top];
    return (
        <span className={cn('flex items-center justify-self-end whitespace-nowrap text-caption font-bold tabular-nums', ice && 'w-full', small ? 'gap-[3px]' : 'gap-1')}>
            {ice ? (
                <Rink g={top} on={ice} small={small} dead={dead} ends={score} />
            ) : (
                shown.map((g, i) => <Dots key={i} g={g} from={i ? (dots(shown[i - 1])?.need ?? 0) : 0} small={small} dead={dead} score={score} />)
            )}
        </span>
    );
}

export const isOn = (game?: LiveGame): game is LiveGame => game?.state === 'LIVE' || game?.state === 'CRIT';

/** The game as a thin line in three periods, filled up to its clock; overtime adds a short fourth. */
export function GameLine({ game, className }: { game: LiveGame; className?: string }) {
    return (
        <span aria-hidden="true" className={cn('flex h-[3px] gap-[3px]', className)}>
            {played(game).map((done, i) => (
                <span key={i} className={cn('overflow-hidden rounded-full bg-surface-3', i < 3 ? 'flex-1' : 'w-1/12')}>
                    <span className="block h-full bg-fg-2 transition-[width] duration-1000" style={{ width: `${done * 100}%` }} />
                </span>
            ))}
        </span>
    );
}

/** The team it is on, or both teams of a bet on the whole game. */
function Crests({ leg }: { leg: Leg }) {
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

/** The name once, then a line for each market: what it is and its dots. */
export function Picks({ name, picks, small, score, className }: { name: string; picks: Pick[]; small?: boolean; score?: boolean; className?: string }) {
    const muted = picks.every(p => p.dead && p.legs.every(isOpen));
    return (
        <span className={cn('grid min-w-0 grid-cols-[minmax(0,auto)_minmax(0,auto)_1fr] items-center gap-x-2 gap-y-1', className)}>
            {picks.map((p, i) => (
                <Fragment key={p.label}>
                    <span title={i ? undefined : name} className={cn('font-bold', muted ? 'text-fg-3' : 'text-fg-1', p.legs[0].leg.kind !== 'manual' && 'truncate')}>
                        {i ? null : name}
                    </span>
                    <span title={p.label || undefined} className={cn('truncate text-fg-3', small ? 'text-micro' : 'text-caption')}>
                        {p.label}
                    </span>
                    <Standing pick={p} small={small} score={score} />
                </Fragment>
            ))}
        </span>
    );
}

/** One player's (or team's) bets beside the crest. `children` goes on a line of its own under them. */
export function EntryRow({ entry: { name, picks }, score, children }: { entry: Entry; score?: boolean; children?: ReactNode }) {
    return (
        <span className="flex min-w-0 items-center gap-2">
            <Crests leg={picks[0].legs[0].leg} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <Picks name={name} picks={picks} score={score} className="text-body" />
                {picks.flatMap(p => p.legs.filter(hasGrid).map(g => <DotGrid key={p.label} g={g} dead={p.dead} />))}
                {children}
            </span>
        </span>
    );
}
