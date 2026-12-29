import { cn } from '@/lib/utils';
import { DatedLog, LogLine, type LogCol } from './DatedLog';
import { goalsIn, tried, type Category, type Game, type Line, type LogRow } from './model';

interface Col {
    label: string;
    value: (r: LogRow) => string | number;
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

/** His games against tonight's opponent, each with its count in the tape's pucks laid on their side. */
export function Meetings({ games, cat, line }: { games: Game[]; cat: Category; line: Line }) {
    const hit = (g: Game) => cat.value(g.r) >= line.k;
    const most = Math.max(line.k, ...games.map(({ r }) => cat.value(r) + tried(cat, r)));
    const puck = `min(11px, (100% - ${(most - 1) * 2}px) / ${most})`;
    const cols = COLS[cat.key].map((c, i): LogCol<Game> => ({
        ...c,
        value: g => c.value(g.r),
        width: c === TOI ? 'w-10' : i === 0 ? 'w-9' : 'w-7',
        tone: i === 0 ? g => (hit(g) ? 'font-bold text-brand' : 'font-semibold text-fg-1') : c === TOI ? () => 'text-fg-3' : undefined,
    }));
    return (
        <DatedLog
            rows={games}
            game={({ r, ago }) => ({ date: r[0], home: r[2] === 1, ago, id: r[10] })}
            seasons
            cols={cols}
            draw={g => {
                const v = cat.value(g.r);
                const goals = goalsIn(cat, g);
                return (
                    <>
                        {Array.from({ length: v + tried(cat, g.r) }, (_, c) => (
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
                        <LogLine x={`calc((${puck} + 2px) * ${line.k - 1} - ${line.k > 1 ? 1.75 : 3}px)`} />
                    </>
                );
            }}
        />
    );
}
