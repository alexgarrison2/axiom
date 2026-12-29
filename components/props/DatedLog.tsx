import * as React from 'react';
import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import { seasonLabel, shortDate } from './model';

export interface LogGame {
    date: string;
    home: boolean;
    /** Seasons back; 0 = this one. */
    ago: number;
    id?: number | null;
    /** Its crest, when the games are not all against one team. */
    opp?: string;
}

export interface LogCol<T> {
    label: string;
    value: (row: T) => React.ReactNode;
    width: string;
    tone?: (row: T) => string;
    /** Left out where the row is narrow: the drawing says it. */
    wide?: boolean;
}

/** The one line a log's drawings are read against. `x` is a CSS length from the left of the drawing. */
export const LogLine = ({ x }: { x: string }) => <span className="absolute inset-y-0 w-[1.5px] bg-fg-1 transition-[left] duration-200 ease-out motion-reduce:transition-none" style={{ left: x }} />;

/**
 * Games as a log, newest first and set off by season, so how recent they are
 * reads down the left edge. `draw` lays each game's count along its row, all on
 * one scale; `head` names the line through them.
 */
export function DatedLog<T>({ rows, game, seasons, cols, draw, head }: { rows: T[]; game: (row: T) => LogGame; seasons: boolean; cols: LogCol<T>[]; draw: (row: T) => React.ReactNode; head?: React.ReactNode }) {
    const groups = [...rows].reverse().reduce<{ ago: number; rows: T[] }[]>((out, row) => {
        const { ago } = game(row);
        const last = out[out.length - 1];
        if (last?.ago === ago) last.rows.push(row);
        else out.push({ ago, rows: [row] });
        return out;
    }, []);
    const crests = rows.some(row => game(row).opp);
    return (
        <table className="w-full table-fixed text-caption tabular-nums">
            <thead>
                <tr className="text-micro uppercase text-fg-3">
                    {seasons ? (
                        <th scope="col" className="w-[2.6rem] pb-1 text-left font-medium lg:w-[3.25rem]">
                            <span className="sr-only">Season</span>
                        </th>
                    ) : null}
                    <th scope="col" className="w-[3.6rem] pb-1 text-left font-medium lg:w-[4.25rem]">
                        <span className="sr-only">Date</span>
                    </th>
                    {crests ? (
                        <th scope="col" className="w-7 pb-1">
                            <span className="sr-only">Opponent</span>
                        </th>
                    ) : null}
                    <td className="px-1">{head ? <span className="relative block h-4">{head}</span> : null}</td>
                    {cols.map(c => (
                        <th key={c.label} scope="col" className={cn('pb-1 text-right font-medium', c.width, c.wide && 'max-lg:hidden', c.label === 'GSAx' && 'normal-case')}>
                            {c.label}
                        </th>
                    ))}
                </tr>
            </thead>
            {groups.map(group => (
                <tbody key={group.ago} className="border-t border-line">
                    {group.rows.map((row, i) => {
                        const g = game(row);
                        const date = `${g.home ? '' : '@ '}${shortDate(g.date)}`;
                        return (
                            <tr key={g.date} className="h-6 hover:bg-fg-1/5">
                                {seasons && i === 0 ? (
                                    <th scope="rowgroup" rowSpan={group.rows.length} className={cn('pt-1 text-left align-top text-micro font-semibold', g.ago ? 'text-fg-3' : 'text-fg-1')}>
                                        {seasonLabel(g.date)}
                                    </th>
                                ) : null}
                                <td className="whitespace-nowrap text-fg-2">
                                    {g.id ? (
                                        <a href={`/games/${g.id}`} className="flex h-6 items-center hover:text-brand">
                                            {date}
                                        </a>
                                    ) : (
                                        date
                                    )}
                                </td>
                                {crests ? <td>{g.opp ? <TeamLogo tri={g.opp} label={g.opp} size={22} /> : null}</td> : null}
                                <td className="px-1" aria-hidden="true">
                                    <span className="relative flex h-6 items-center gap-0.5">{draw(row)}</span>
                                </td>
                                {cols.map(c => (
                                    <td key={c.label} className={cn('text-right', c.wide && 'max-lg:hidden', c.tone?.(row) ?? 'text-fg-2')}>
                                        {c.value(row)}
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
