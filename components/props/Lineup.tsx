import * as React from 'react';
import { cn } from '@/lib/utils';
import { HitTape } from './HitTape';
import { american, fairAmerican, shortName, type Category, type ChartRow, type Line, type PropPlayer, type UnitStats } from './model';

/** The team's last 20, oldest first: a filled dot for each game they played as a unit, a hollow one for each they did not. */
function Together({ stats, pp }: { stats: UnitStats; pp: boolean }) {
    const played = [...stats.last].filter(m => m !== '-').length;
    const as = [...stats.last].filter(m => m === '1').length;
    return (
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-micro font-medium uppercase tracking-chip">
            <span className="flex gap-[3px]" role="img" aria-label={`Played as a unit in ${as} of the last ${played}${pp ? ' with a power play' : ''}`} title={`Oldest to newest. ${stats.gp} ${stats.gp === 1 ? 'game' : 'games'} as a unit this season${pp ? '; a dash is a game without a power play' : ''}`}>
                {[...stats.last].map((m, i) =>
                    m === '-' ? <span key={i} className="my-auto h-px w-2 bg-fg-disabled" /> : <span key={i} className={cn('h-2 w-2 rounded-full border', m === '1' ? 'border-brand bg-brand' : 'border-[var(--mute)]')} />,
                )}
            </span>
            {stats.gp ? (
                <span className="whitespace-nowrap text-fg-3">
                    <b className="text-caption font-semibold tracking-normal text-fg-1">{as}</b> of {played} together
                </span>
            ) : (
                <span className="whitespace-nowrap font-semibold text-warn">First time this season</span>
            )}
        </p>
    );
}

/** One member's part of what the unit does; whoever leads it (or is level with the leader) is lit. */
function Part({ v, most, lead, fill }: { v: number; most: number; lead: boolean; fill: string }) {
    return (
        <span className="flex items-center gap-1.5">
            <span className="relative h-3 min-w-0 flex-1" aria-hidden="true">
                <span className={cn('bar-fill absolute inset-0', lead ? fill : 'bg-[var(--mute)]')} style={{ clipPath: `inset(0 ${(100 - (v / most) * 100).toFixed(1)}% 0 0 round 2px)` }} />
            </span>
            <span className={cn('w-8 shrink-0 text-right', lead ? 'font-semibold text-fg-1' : 'text-fg-2')}>{v}%</span>
        </span>
    );
}

interface UnitProps {
    tag: string;
    moved?: PropPlayer['move'];
    rows: ChartRow[];
    stats: UnitStats | undefined;
    p: PropPlayer;
    byId: Map<number, PropPlayer>;
    cat: Category;
    line: Line;
}

/** A unit: how long it has been together, who shoots on it and who passes, his mates' last 10 against the same line and their price for a point. */
export function Unit({ tag, moved, rows, stats, p, byId, cat, line }: UnitProps) {
    const split = stats && stats.shots.length === rows.length ? stats : null;
    const most = split ? Math.max(...split.shots, ...split.assists, 1) : 1;
    const lead = (list: number[], i: number) => list[i] >= Math.max(...list) - 2;
    const th = 'pb-1 font-medium';
    return (
        <section className="min-w-0 flex-1" aria-label={tag}>
            <div className="flex min-h-7 items-center gap-3">
                <h4 className={cn('text-body-sm font-bold', moved === 'up' ? 'text-warn' : 'text-fg-1')} title={moved === 'new' ? 'New to the lineup' : moved ? `Moved ${moved} the lineup` : undefined}>
                    {tag}
                    {moved ? <span className="ml-1 text-micro font-medium uppercase">{moved}</span> : null}
                </h4>
                {stats ? <Together stats={stats} pp={tag.startsWith('PP')} /> : null}
            </div>
            <table className="mt-1 w-full table-fixed text-caption tabular-nums">
                <thead>
                    <tr className="text-micro uppercase text-fg-3">
                        <th scope="col" className={cn(th, 'w-[30%] text-left')}>
                            <span className="sr-only">Skater</span>
                        </th>
                        {split ? (
                            <>
                                <th scope="col" className={cn(th, 'pr-3 text-left')} title="His part of the unit's unblocked shot attempts, from each skater's own rate this season and last">
                                    Shoots
                                </th>
                                <th scope="col" className={cn(th, 'pr-3 text-left')} title="His part of the unit's assists, from each skater's own rate this season and last">
                                    Passes
                                </th>
                            </>
                        ) : null}
                        <th scope="col" className={cn(th, 'hidden w-[62px] text-left [@container(min-width:60rem)]:table-cell')} title={`${cat.stat} ${line.label}, last 10`}>
                            L10
                        </th>
                        <th scope="col" className={cn(th, 'w-12 text-right')} title="1+ point: book price (pony xG when unposted)">
                            1+ PT
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(([slot, name, id], i) => {
                        const m = id != null ? byId.get(id) : undefined;
                        const self = id === p.id;
                        const price = m?.book?.p1?.over;
                        return (
                            <tr key={name} className={cn('h-8 border-t border-line', self && 'bg-brand/5')} aria-current={self || undefined}>
                                <th scope="row" className={cn('truncate pr-2 text-left', self ? 'font-semibold text-brand' : 'font-normal text-fg-1')} title={name}>
                                    {slot ? <span className="mr-1.5 inline-block w-5 text-micro font-normal text-fg-3 cq-max-md:hidden">{slot}</span> : null}
                                    {shortName(name)}
                                </th>
                                {split ? (
                                    <>
                                        <td className="pr-3">
                                            <Part v={split.shots[i]} most={most} lead={lead(split.shots, i)} fill="bg-brand" />
                                        </td>
                                        <td className="pr-3">
                                            <Part v={split.assists[i]} most={most} lead={lead(split.assists, i)} fill="bg-[var(--assist)]" />
                                        </td>
                                    </>
                                ) : null}
                                <td className="hidden [@container(min-width:60rem)]:table-cell">{m ? <HitTape log={m.log} cat={cat} line={line} games={10} size="compact" className="h-6" /> : null}</td>
                                <td className="text-right">{price != null ? <span className="text-fg-1">{american(price)}</span> : m?.fair?.p1 != null ? <span className="text-model">{fairAmerican(m.fair.p1)}</span> : <span className="text-fg-disabled">—</span>}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </section>
    );
}
