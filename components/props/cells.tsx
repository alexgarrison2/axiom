import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * How a cell lights for a 0-1 value: one hue (no traffic light) mixed into the surface in OKLab, so
 * equal steps look equal, and climbing faster from 60% up, where the bets are. The text turns dark
 * at 74%, where dark and white read equally well on the fill (4.6:1).
 */
const heat = (p: number): React.CSSProperties => ({
    background: `color-mix(in oklab, var(--brand) ${(4 + 96 * Math.max(0, (p - 0.2) / 0.8) ** 1.6).toFixed(1)}%, var(--surface-2))`,
    color: p >= 0.74 ? 'var(--brand-ink)' : p >= 0.6 ? '#fff' : p >= 0.4 ? 'var(--text-1)' : 'var(--text-2)',
});

/** A shaded value, with the small print under it. `lit` is how far it lights, full from 1 up; null leaves it plain (a thin sample). */
export function HeatCell({ lit: share, value, sub, className }: { lit: number | null; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
    const lit = share == null ? null : Math.min(1, share);
    return (
        <span className={cn('flex flex-col items-center justify-center rounded-chip leading-none', lit == null ? 'text-fg-3' : lit >= 0.6 && 'font-semibold', className)} style={lit == null ? undefined : heat(lit)}>
            <span>{value}</span>
            {sub != null ? <span className={cn('text-micro font-normal', lit != null && lit < 0.6 && 'opacity-80')}>{sub}</span> : null}
        </span>
    );
}

/** Fair minus book in points: green over zero, red under, lit from +5.0. */
export function EdgeValue({ e, className }: { e: number | null; className?: string }) {
    if (e == null) return <span className="text-fg-disabled">—</span>;
    const v = Math.round(e * 1000) / 10;
    return (
        <span
            className={cn(
                'inline-flex justify-end rounded-chip px-1 py-0.5 font-semibold',
                v > 0 ? 'text-pos' : v < 0 ? 'text-neg' : 'text-fg-2',
                v >= 5 && 'bg-pos/10 shadow-[0_0_12px_rgb(var(--pos-rgb)/0.25)]',
                className,
            )}
        >
            {v > 0 ? '+' : ''}
            {v.toFixed(1)}
        </span>
    );
}
