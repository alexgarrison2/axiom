import { cn } from '@/lib/utils';
import { DatedLog, LogLine, type LogCol } from './DatedLog';
import { seasonStart, type Category, type GoalieStart } from './model';

const one = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;

/**
 * The goalie's last starts, drawn on what the category turns on: the shots he
 * faced for a shot prop, the goals he let in for the rest. The line is the
 * league's average start, and a night past it is lit: the softer, the brighter.
 */
export function Starts({ rows, avg, cat, current }: { rows: GoalieStart[]; avg: [number, number]; cat: Category; current: number }) {
    const shots = cat.key === 'sog';
    const at = shots ? 3 : 4;
    const usual = Number(avg[shots ? 0 : 1].toFixed(1));
    const past = (r: GoalieStart) => r[at] >= usual;
    const most = Math.max(...rows.map(r => r[at]), Math.ceil(usual * (shots ? 1.1 : 1)));
    // Goals are the pucks of the log beside it; shots, thirty a night, are one bar.
    const puck = `min(11px, (100% - ${(most - 1) * 2}px) / ${most})`;
    // The average falls inside a puck, never in the gap after it, so three goals reach a line at 2.9.
    const whole = Math.ceil(usual) - 1;
    const x = shots ? `${(usual / most) * 100}%` : `calc((${puck} + 2px) * ${whole} + ${puck} * ${(usual - whole).toFixed(1)} - 0.75px)`;
    const main = (r: GoalieStart) => (past(r) ? 'font-bold text-brand' : 'font-semibold text-fg-1');
    // The season labels take the second count's room on a phone.
    const seasons = rows.some(r => seasonStart(r[0]) < current);
    const sa: LogCol<GoalieStart> = { label: 'SA', value: r => r[3], width: 'w-8', tone: shots ? main : undefined, wide: seasons && !shots };
    const ga: LogCol<GoalieStart> = { label: 'GA', value: r => r[4], width: 'w-8', tone: shots ? undefined : main, wide: seasons && shots };
    const cols: LogCol<GoalieStart>[] = [
        ...(shots ? [sa, ga] : [ga, sa]),
        { label: 'SV%', value: r => (r[3] ? (1 - r[4] / r[3]).toFixed(3).replace(/^0/, '') : '—'), width: 'w-11' },
        { label: 'GSAx', value: r => one(r[5]), width: 'w-11', tone: () => 'text-model' },
    ];
    return (
        <DatedLog
            rows={rows}
            game={r => ({ date: r[0], opp: r[1], home: r[2] === 1, ago: current - seasonStart(r[0]), id: r[6] })}
            seasons={seasons}
            cols={cols}
            head={
                <span className="absolute -translate-x-1/2 whitespace-nowrap text-fg-1" style={{ left: `clamp(1.75rem, ${x}, 100% - 1.75rem)` }} title={`Average NHL start: ${usual} ${shots ? 'shots faced' : 'goals allowed'}`}>
                    NHL {usual}
                </span>
            }
            draw={r => {
                const tone = cn('h-3 transition-colors duration-200 motion-reduce:transition-none', past(r) ? 'bg-brand' : 'bg-[var(--mute)]');
                return (
                    <>
                        {shots ? <span className={cn(tone, 'rounded-r-chip')} style={{ width: `${(r[3] / most) * 100}%` }} /> : Array.from({ length: r[4] }, (_, i) => <span key={i} className={cn(tone, 'shrink-0 rounded-chip')} style={{ width: puck }} />)}
                        <LogLine x={x} />
                    </>
                );
            }}
        />
    );
}
