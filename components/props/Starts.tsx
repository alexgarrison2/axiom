import * as React from 'react';
import { TeamLogo } from '@/components/views/TeamLogo';
import { gradeStart } from '@/lib/goalie-start';
import { cn } from '@/lib/utils';
import { seasonLabel, shortDate, type GoalieStart } from './model';

/** The strip is this many shots long, so every goalie is on one scale; a busier night of his stretches it. */
const SHOTS = 40;
const GAP = 1.5;

const VERDICT = {
    quality: { tone: 'text-pos', title: 'Quality start: saved .903, or .885 on 20 shots or fewer' },
    bad: { tone: 'text-neg', title: 'Bad start: saved under .850' },
    pulled: { tone: 'text-neg', title: 'Another goalie came in after three or more against him' },
    left: { tone: 'text-warn', title: 'Another goalie came in with fewer than three against him: often an injury' },
};

/** How a start went; null for a middling one. */
const verdict = ([, , , sa, ga, , , , relieved]: GoalieStart): keyof typeof VERDICT | null => (relieved ? (ga >= 3 ? 'pulled' : 'left') : gradeStart(sa, sa - ga));

const NUMBERS = 'grid shrink-0 grid-cols-[1.5rem_3.25rem_2.375rem] gap-x-1.5 text-right';

/** Goals saved above expected that night: green over zero, red under, and louder the further out. */
function Saved({ v }: { v: number }) {
    const by = Math.round(v * 10) / 10;
    const far = Math.abs(by);
    const tone = by > 0 ? ['bg-pos/[0.07] text-pos', 'bg-pos/[0.18] text-pos', 'bg-pos text-bg'] : ['bg-neg/[0.07] text-neg', 'bg-neg/[0.18] text-neg', 'bg-neg text-bg'];
    return (
        <b className={cn('rounded-chip text-center font-semibold', by ? tone[far >= 1.5 ? 2 : far >= 0.5 ? 1 : 0] : 'text-fg-2')}>
            {by > 0 ? '+' : by < 0 ? '−' : ''}
            {far.toFixed(1)}
        </b>
    );
}

/**
 * The goalie's last starts, newest first: every shot he faced that night as a block, in order, with the
 * ones that went in lit. So the length is his workload, the lit blocks what he gave up and when, and a
 * strip that ends in a cross is a night cut short. A word says how it went.
 */
export function Starts({ rows, avg, current }: { rows: GoalieStart[]; avg: [number, number]; current: number }) {
    const nights = [...rows].reverse();
    const usual = Number(avg[0].toFixed(1));
    const most = Math.max(SHOTS, ...rows.map(r => r[3]));
    const block = `calc((100% - ${GAP * (most - 1)}px) / ${most})`;
    const x = `calc((100% + ${GAP}px) * ${(usual / most).toFixed(4)} - ${GAP / 2}px)`;
    const tally = (['quality', 'bad', 'pulled'] as const).map(went => ({ went, n: rows.filter(r => verdict(r) === went).length })).filter(t => t.n);
    return (
        <div className="text-caption tabular-nums">
            <div className="flex items-end gap-1.5 pb-1 text-micro uppercase text-fg-3">
                <p className="flex min-w-0 flex-1 gap-x-2 whitespace-nowrap sm:gap-x-3">
                    {tally.map(({ went, n }) => (
                        <span key={went} title={VERDICT[went].title}>
                            <b className={cn('text-body-sm font-bold', VERDICT[went].tone)}>{n}</b> {went}
                        </span>
                    ))}
                </p>
                <p className={NUMBERS} aria-hidden="true">
                    <span>Min</span>
                    <span>GA on SA</span>
                    <span className="text-center normal-case">GSAx</span>
                </p>
            </div>
            <ol>
                {nights.map((r, i) => {
                    const [date, opp, home, sa, ga, gsax, id, minutes, , scored = Array.from({ length: ga }, (_, k) => k + 1)] = r;
                    const went = verdict(r);
                    const season = seasonLabel(date);
                    const older = i > 0 && seasonLabel(nights[i - 1][0]) !== season;
                    const out = went === 'pulled' || went === 'left';
                    return (
                        <li key={id}>
                            {older || (i === 0 && Number(season.slice(0, 2)) !== current % 100) ? <p className="border-t border-line pt-1 text-micro font-semibold text-fg-3">{season}</p> : null}
                            <a
                                href={`/games/${id}`}
                                aria-label={`${shortDate(date)} ${home ? 'vs' : 'at'} ${opp}: ${ga} against on ${sa} shots${minutes == null ? '' : ` in ${minutes} minutes`}${went ? `, ${went}${out ? '' : ' start'}` : ''}, ${gsax.toFixed(1)} goals saved above expected`}
                                className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-2 border-t border-line py-0.5 hover:bg-fg-1/5 focus-visible:outline-offset-[-2px]"
                            >
                                <TeamLogo tri={opp} size={28} />
                                <span className="min-w-0">
                                    <span className="flex items-center gap-1.5 leading-4 text-fg-2">
                                        <span className="w-[3.4rem] shrink-0 whitespace-nowrap sm:w-[3.75rem]">
                                            {home ? '' : '@ '}
                                            {shortDate(date)}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate">{went ? <b title={VERDICT[went].title} className={cn('text-micro font-bold uppercase tracking-chip', VERDICT[went].tone)}>{went}</b> : null}</span>
                                        <span className={NUMBERS}>
                                            <span className={cn(went && out && ['font-bold', VERDICT[went].tone])}>{minutes ?? '—'}</span>
                                            <span title={sa ? `${(1 - ga / sa).toFixed(3).replace(/^0/, '')} save percentage` : undefined}>
                                                <b className={ga ? 'font-bold text-brand' : 'font-semibold text-fg-1'}>{ga}</b> on <b className="font-semibold text-fg-1">{sa}</b>
                                            </span>
                                            <Saved v={gsax} />
                                        </span>
                                    </span>
                                    <span className="relative mt-px flex h-[13px] items-center" style={{ gap: GAP }}>
                                        {Array.from({ length: sa }, (_, k) => (
                                            <span key={k} style={{ width: block }} className={cn('shrink-0 rounded-[1.5px]', scored.includes(k + 1) ? 'h-3 bg-brand' : 'h-[7px] bg-[var(--mute)]')} />
                                        ))}
                                        {went && out ? (
                                            <svg aria-hidden="true" width={8} height={8} viewBox="0 0 8 8" className={cn('ml-0.5 shrink-0', VERDICT[went].tone)}>
                                                <path d="M1 1l6 6M7 1l-6 6" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
                                            </svg>
                                        ) : null}
                                        <span className="absolute inset-y-0 w-[1.5px] bg-fg-1 shadow-[1px_0_0_var(--surface-2),-1px_0_0_var(--surface-2)]" style={{ left: x }} />
                                    </span>
                                </span>
                            </a>
                        </li>
                    );
                })}
            </ol>
            <p className="relative ml-9 h-4 text-micro text-fg-1" title={`Average NHL start: ${usual} shots faced`}>
                <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: x }}>
                    NHL {usual}
                </span>
            </p>
        </div>
    );
}
