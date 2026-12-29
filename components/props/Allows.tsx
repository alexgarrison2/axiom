import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import { HeatCell } from './cells';
import { ALLOWED_FOR, groupFor, softRank, type AllowedStat, type Category, type PropPlayer, type PropsDetailDoc, type PropsDoc } from './model';

const STATS: Record<AllowedStat, { label: string; title: string; digits: number }> = {
    sog: { label: 'SOG', title: 'Shots on goal allowed per game', digits: 1 },
    g: { label: 'Goals', title: 'Goals allowed per game', digits: 2 },
    a: { label: 'Assists', title: 'Assists allowed per game', digits: 2 },
    pts: { label: 'Points', title: 'Points allowed per game', digits: 2 },
    ppp: { label: 'PPP', title: 'Power-play points allowed per game', digits: 2 },
    att: { label: 'Attempts', title: 'Shot attempts allowed per game, all skaters', digits: 1 },
    xga: { label: 'xG', title: 'pony xG allowed per game, all skaters', digits: 2 },
    ppo: { label: 'PP opp', title: 'Power plays given up per game', digits: 2 },
    pk: { label: 'PK', title: 'Penalty kill', digits: 1 },
};

/**
 * What tonight's opponent gives up on the stats behind the category, over the season, its last 20 and 10
 * and in tonight's building. Shots and scoring are counted against his own position group. The rank under
 * each value sets its light: the softer the matchup, the brighter.
 */
export function Allows({ p, cat, doc, shared, season }: { p: PropPlayer; cat: Category; doc: PropsDoc; shared: PropsDetailDoc | null | undefined; season: string }) {
    const tri = p.opp ?? '';
    const windows: { key: string; label: string; title: string }[] = [
        { key: 'szn', label: season, title: 'this season' },
        { key: 'l20', label: 'L20', title: 'last 20 games' },
        { key: 'l10', label: 'L10', title: 'last 10 games' },
        // His road game is their home game.
        p.home ? { key: 'a', label: 'Road', title: 'on the road' } : { key: 'h', label: 'Home', title: 'at home' },
    ];
    const teams = Object.keys(shared?.allowed?.teams ?? doc.allowed ?? {}).length;
    return (
        <section className="min-w-0">
            <table className="w-full table-fixed text-caption tabular-nums">
                <thead>
                    <tr className="h-7">
                        <th scope="col" className="label w-[5.25rem] text-left">
                            <span className="flex items-center gap-1.5 whitespace-nowrap">
                                <TeamLogo tri={tri} label={tri} size={22} /> allow
                            </span>
                        </th>
                        {windows.map(w => (
                            <th key={w.key} scope="col" className="text-center text-micro font-medium uppercase text-fg-3" title={`${tri} ${w.title}`}>
                                {w.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {ALLOWED_FOR[cat.key].map(stat => {
                        const s = STATS[stat];
                        const group = groupFor(stat, p.pos);
                        const key = `${stat}${group ?? ''}`;
                        const cells = shared?.allowed?.teams[tri]?.[key];
                        return (
                            <tr key={stat}>
                                <th scope="row" className={cn('whitespace-nowrap pr-1 text-left text-micro font-medium tracking-chip text-fg-2', stat !== 'xga' && 'uppercase')} title={group ? `${s.title} to ${group === 'D' ? 'defencemen' : 'forwards'}` : s.title}>
                                    {s.label} {group ? <b className="font-semibold text-fg-1">to {group}</b> : null}
                                </th>
                                {windows.map(w => {
                                    // The board carries the season itself, for when the shared file is late or missing.
                                    const cell = cells?.[shared!.allowed!.windows.indexOf(w.key)] ?? (w.key === 'szn' ? doc.allowed?.[tri]?.[key] : null);
                                    if (!cell) {
                                        return (
                                            <td key={w.key} className="p-px text-center text-fg-disabled">
                                                <span className="flex h-9 items-center justify-center">{shared === undefined ? '' : '—'}</span>
                                            </td>
                                        );
                                    }
                                    const [value, rank, killed, faced] = cell as [number, number, number?, number?];
                                    const say = stat === 'pk' ? `${killed == null ? '' : `, ${killed} of ${faced} killed`}; #${rank} (1 = best)` : `; #${rank} (1 = most)`;
                                    return (
                                        <td key={w.key} className="p-px" title={`${s.title}${group ? ` to ${group === 'D' ? 'defencemen' : 'forwards'}` : ''}, ${w.title}: ${value.toFixed(s.digits)}${stat === 'pk' ? '%' : ''}${say}`}>
                                            <HeatCell lit={1 - (softRank(stat, rank, teams) - 1) / Math.max(1, teams - 1)} value={`${value.toFixed(s.digits)}${stat === 'pk' ? '%' : ''}`} sub={`#${rank}`} className="h-9" />
                                        </td>
                                    );
                                })}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </section>
    );
}
