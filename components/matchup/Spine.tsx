import type { Prediction, Side } from '@/types/prediction';
import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';

export const SIDES: Side[] = ['away', 'home'];

/** Away's half, the spine of labels, home's half. Every mirrored row uses these columns, so the labels run down one line. */
const COLS = 'grid grid-cols-[minmax(0,1fr)_2.25rem_4.5rem_2.25rem_minmax(0,1fr)] items-center gap-x-1.5 cq-md:grid-cols-[minmax(0,1fr)_2.5rem_5.5rem_2.5rem_minmax(0,1fr)] cq-md:gap-x-2';

/** One team's half of a row. */
export interface Half {
    /** The number, beside the spine. */
    text: string | null;
    /** The bar's length, 0-100. */
    pct: number | null;
    /** League rank, at the bar's tip. */
    rank?: number | null;
}

/** League rank from which the number at the tip is bold. */
const TOP = 8;

function Wing({ side, half, color, lit, ranked }: { side: Side; half: Half | null; color: string; lit: number; ranked: boolean }) {
    const away = side === 'away';
    if (!half || half.pct == null) return <span />;
    const w = Math.max(half.pct, 2);
    const rest = (100 - w).toFixed(1);
    return (
        <span className="relative h-full min-w-0">
            {/* Room at the outer end for the rank at a full bar's tip. */}
            <span className={cn('absolute inset-y-0', away ? 'right-0' : 'left-0', ranked ? (away ? 'left-8' : 'right-8') : 'inset-x-0')}>
                <span
                    data-bar={side}
                    className={cn('absolute inset-x-0 top-1/2 h-3.5 -translate-y-1/2 transition-[clip-path,opacity] duration-200 ease-out motion-reduce:transition-none', away ? 'bar-fill-away' : 'bar-fill')}
                    style={{ background: color, opacity: lit, clipPath: away ? `inset(0 0 0 ${rest}% round 3px 0 0 3px)` : `inset(0 ${rest}% 0 0 round 0 3px 3px 0)` }}
                />
                {half.rank != null ? (
                    // As wide as the track and slid in from its outer end, so nothing ever reaches past the sheet.
                    <span className="absolute inset-0 transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `translateX(${away ? '' : '-'}${rest}%)` }}>
                        <span
                            data-rank
                            className={cn('absolute top-1/2 -translate-y-1/2 text-micro leading-none tabular-nums', away ? 'right-full pr-1.5' : 'left-full pl-1.5', half.rank <= TOP ? 'font-bold text-fg-1' : 'text-fg-3')}
                        >
                            #{half.rank}
                        </span>
                    </span>
                ) : null}
            </span>
        </span>
    );
}

/**
 * One row of the tornado: what it measures on the spine, each team's number beside it and its bar growing out into
 * its own half. The side with the edge is lit and bold, the other dimmed; a near-tie leaves both between.
 */
export function SpineRow({ id, label, away, home, colors, edge, about, loading }: { id: string; label: React.ReactNode; away: Half | null; home: Half | null; colors: Record<Side, string>; edge: Side | null; about: string; loading?: boolean }) {
    const half = { away, home };
    const ranked = away?.rank != null || home?.rank != null;
    const wing = (side: Side) =>
        loading ? <span className="h-3.5 animate-pulse rounded-[3px] bg-fg-1/5" /> : <Wing side={side} half={half[side]} color={colors[side]} lit={!edge ? 0.6 : edge === side ? 1 : 0.3} ranked={ranked} />;
    const number = (side: Side) => (
        <span className={cn('whitespace-nowrap text-caption tabular-nums', side === 'away' && 'text-right', !edge ? 'text-fg-2' : edge === side ? 'font-bold text-fg-1' : 'text-fg-3')}>
            {half[side] ? (half[side]!.text ?? (loading ? '' : '—')) : null}
        </span>
    );
    return (
        <li data-row={id} data-edge={edge ?? 'none'} title={about}>
            <span className="sr-only">{about}</span>
            <span aria-hidden="true" className={cn(COLS, 'h-7')}>
                {wing('away')}
                {number('away')}
                <span className="whitespace-nowrap text-center text-micro font-semibold uppercase tracking-chip text-fg-2">{label}</span>
                {number('home')}
                {wing('home')}
            </span>
        </li>
    );
}

/** The two teams over their halves: crest at the outer edge, the tri on a stroke of the colour its bars use, a line beneath. */
export function SideHeads({ p, colors, children }: { p: Prediction; colors: Record<Side, string>; children: (side: Side) => React.ReactNode }) {
    return (
        <div className="grid grid-cols-2 gap-x-3">
            {SIDES.map(side => (
                <div key={side} className={cn('flex min-w-0 items-center gap-2.5', side === 'home' && 'flex-row-reverse text-right')}>
                    <TeamLogo tri={p[side].team.triCode} src={p[side].team.logoUrl} size={48} />
                    <div className={cn('flex min-w-0 flex-col', side === 'home' && 'items-end')}>
                        <span className="font-display text-title font-bold uppercase leading-none text-fg-1">{p[side].team.triCode}</span>
                        <span aria-hidden="true" className="mt-1 h-[3px] w-6 rounded-full" style={{ background: colors[side] }} />
                        {children(side)}
                    </div>
                </div>
            ))}
        </div>
    );
}
