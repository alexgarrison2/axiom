import { cn } from '@/lib/utils';
import { goalsIn, seasonLabel, shortDate, tried, type Category, type Game, type Line, type LogRow } from './model';

interface Col {
    label: string;
    value: (r: LogRow) => string | number;
    /** Left out where the row is narrow: the pucks say it. */
    wide?: boolean;
}

const TOI: Col = { label: 'TOI', value: r => r[3].toFixed(1) };
const G: Col = { label: 'G', value: r => r[4] };
const A: Col = { label: 'A', value: r => r[5] };
const SOG: Col = { label: 'SOG', value: r => r[6] };
const ATT: Col = { label: 'Att', value: r => r[9] ?? '—', wide: true };
const PTS: Col = { label: 'PTS', value: r => r[4] + r[5] };
const PPP: Col = { label: 'PPP', value: r => r[7] };

/** The category's own count first, then what goes with it. */
const COLS: Record<Category['key'], Col[]> = { sog: [SOG, ATT, G, A, TOI], g: [G, SOG, ATT, A, TOI], pts: [PTS, G, A, SOG, TOI], a: [A, G, PTS, TOI], ppp: [PPP, PTS, TOI] };

/**
 * His games against tonight's opponent as a log, newest first and set off by season, so how recent
 * they are reads down the left edge. Each has its count in the tape's pucks laid on their side, read
 * against the one line.
 */
export function Meetings({ games, cat, line }: { games: Game[]; cat: Category; line: Line }) {
    const hit = (g: Game) => cat.value(g.r) >= line.k;
    const most = Math.max(line.k, ...games.map(({ r }) => cat.value(r) + tried(cat, r)));
    const puck = `min(11px, (100% - ${(most - 1) * 2}px) / ${most})`;
    const cols = COLS[cat.key];
    const seasons = [...games].reverse().reduce<Game[][]>((out, g) => {
        const last = out[out.length - 1];
        if (last?.[0].ago === g.ago) last.push(g);
        else out.push([g]);
        return out;
    }, []);
    return (
        <table className="w-full table-fixed text-caption tabular-nums">
            <thead>
                <tr className="text-micro uppercase text-fg-3">
                    <th scope="col" className="w-[2.6rem] pb-1 text-left font-medium cq-3xl:w-[3.25rem]">
                        <span className="sr-only">Season</span>
                    </th>
                    <th scope="col" className="w-[3.6rem] pb-1 text-left font-medium cq-3xl:w-[4.25rem]">
                        <span className="sr-only">Date</span>
                    </th>
                    <td className="px-1" />
                    {cols.map((c, i) => (
                        <th key={c.label} scope="col" className={cn('pb-1 text-right font-medium', c === TOI ? 'w-10' : i === 0 ? 'w-9' : 'w-7', c.wide && 'cq-max-3xl:hidden')}>
                            {c.label}
                        </th>
                    ))}
                </tr>
            </thead>
            {seasons.map(part => (
                <tbody key={part[0].ago} className="border-t border-line">
                    {part.map((g, i) => {
                        const { r, ago } = g;
                        const date = `${r[2] ? '' : '@ '}${shortDate(r[0])}`;
                        const v = cat.value(r);
                        const goals = goalsIn(cat, g);
                        return (
                            <tr key={r[0]} className="h-6 hover:bg-fg-1/5">
                                {i === 0 ? (
                                    <th scope="rowgroup" rowSpan={part.length} className={cn('pt-1 text-left align-top text-micro font-semibold', ago ? 'text-fg-3' : 'text-fg-1')}>
                                        {seasonLabel(r[0])}
                                    </th>
                                ) : null}
                                <td className="whitespace-nowrap text-fg-2">
                                    {r[10] ? (
                                        <a href={`/games/${r[10]}`} className="flex h-6 items-center hover:text-brand">
                                            {date}
                                        </a>
                                    ) : (
                                        date
                                    )}
                                </td>
                                <td className="px-1" aria-hidden="true">
                                    <span className="relative flex h-6 items-center gap-0.5">
                                        {Array.from({ length: v + tried(cat, r) }, (_, c) => (
                                            <span
                                                key={c}
                                                style={{ width: puck }}
                                                className={cn(
                                                    'h-3 shrink-0 rounded-chip transition-colors duration-200 motion-reduce:transition-none',
                                                    c >= v ? 'border border-fg-3/55' : goals != null && c >= goals ? 'bg-[var(--assist)]' : hit(g) || goals != null ? 'bg-brand' : 'bg-[var(--mute)]',
                                                    goals != null && !hit(g) && 'opacity-40',
                                                )}
                                            />
                                        ))}
                                        <span
                                            className="absolute inset-y-0 w-[1.5px] bg-fg-1 transition-[left] duration-200 ease-out motion-reduce:transition-none"
                                            style={{ left: `calc((${puck} + 2px) * ${line.k - 1} - ${line.k > 1 ? 1.75 : 3}px)` }}
                                        />
                                    </span>
                                </td>
                                {cols.map((c, k) => (
                                    <td key={c.label} className={cn('text-right', c.wide && 'cq-max-3xl:hidden', k === 0 ? (hit(g) ? 'font-bold text-brand' : 'font-semibold text-fg-1') : c === TOI ? 'text-fg-3' : 'text-fg-2')}>
                                        {c.value(r)}
                                    </td>
                                ))}
                            </tr>
                        );
                    })}
                </tbody>
            ))}
        </table>
    );
}
