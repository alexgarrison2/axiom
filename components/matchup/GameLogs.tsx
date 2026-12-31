import { Fragment } from 'react';
import type { InjuryView, Meeting, Prediction, Side } from '@/types/prediction';
import { CutMark } from '@/components/props/Cuts';
import { clashSafePair } from '@/components/ui/team-color';
import { TeamLogo } from '@/components/views/TeamLogo';
import { entryStartedBy, fmtRecord, recordOfEntries, type FormEntry } from '@/lib/matchup/form';
import { lastName, shortDate } from '@/lib/matchup/format';
import { termHref } from '@/lib/matchup/glossary-links';
import { teamChip } from '@/lib/matchup/pills';
import { cn } from '@/lib/utils';
import { seasonOfGameId, shortSeason } from '@/utils/team-stats/season';
import type { GameRow } from '@/utils/team-stats/types';
import { Heading } from './Heading';
import { SIDES } from './Spine';
import { GAMES, type Matchup } from './useMatchup';

/** The lanes every column of a strip shares: opponent, result, tonight's starter in net, expected goals, power play, penalty kill. */
const LANES = 'grid grid-rows-[2.75rem_2.5rem_0.75rem_1.375rem_2.25rem_2.25rem]';
/** A game tonight's starter started, and beside his name the key to it. */
const DOT = 'h-1.5 w-1.5 shrink-0 rounded-full bg-goalie';
/** Height of a special-teams lane left for its pips. */
const PIPS = 30;

/** A loss is the loud one: solid red among quiet greens. A game that went past regulation is hollow, won or lost. */
const CHIP = {
    W: 'bg-pos/[0.18] text-pos',
    L: 'bg-neg text-bg',
    OTW: 'text-pos ring-[1.5px] ring-inset ring-pos/60',
    OTL: 'bg-neg/10 text-neg ring-[1.5px] ring-inset ring-neg',
} as const;
const RESULT = { W: 'win', L: 'loss', OTL: 'overtime loss' } as const;

/** A pip per chance on the lane's axis, the goals first and lit: power plays stand on it, penalty kills hang from it. */
function Pips({ goals, chances, tone, hang }: { goals: number; chances: number; tone: string; hang?: boolean }) {
    const gap = chances > 6 ? 1 : 2;
    const h = Math.min(4.5, (PIPS - gap * (chances - 1)) / chances);
    return (
        <span className={cn('mx-auto flex h-full w-4 cq-md:w-5', hang ? 'flex-col pt-1' : 'flex-col-reverse pb-1')} style={{ gap }}>
            {Array.from({ length: chances }, (_, i) => (
                <span key={i} style={{ height: h }} className={cn('shrink-0 rounded-[1px]', i < goals ? tone : 'bg-fg-1/[0.16]')} />
            ))}
        </span>
    );
}

const share = (r: Pick<GameRow, 'xgf' | 'xga'>) => (r.xgf + r.xga > 0 ? r.xgf / (r.xgf + r.xga) : null);

function Game({ e, off, his }: { e: FormEntry; off: boolean; his: boolean }) {
    const r = e.game?.row;
    const xg = r ? share(r) : null;
    const late = e.outcome === 'OTL' || (e.outcome === 'W' && e.extra != null);
    // Nothing at two fifths of the expected goals, full at two thirds: the range games live in.
    const heat = xg == null ? 0 : Math.max(0, Math.min(1, (xg - 0.4) / 0.25));
    const words = [
        `${shortDate(e.date)} ${e.home ? 'vs' : 'at'} ${e.opp}: ${RESULT[e.outcome]} ${e.gf}-${e.ga}${e.extra ? ` in ${e.extra}` : ''}`,
        r ? null : 'the rest is not in yet',
        r && xg != null ? `${Math.round(xg * 100)}% of the expected goals (${r.xgf.toFixed(1)} to ${r.xga.toFixed(1)})` : null,
        r ? `${r.ppg} for ${r.ppo} on the power play` : null,
        r ? `${r.pko - r.ppga} of ${r.pko} penalties killed` : null,
        e.starter ? `${e.starter} in net${his ? ", tonight's starter" : ''}` : null,
    ].filter(Boolean);
    return (
        <a
            href={`/games/${e.key}`}
            title={words.join('\n')}
            aria-label={words.join(', ')}
            data-game={e.outcome}
            className={cn(LANES, 'min-w-0 rounded-control text-center text-micro tabular-nums transition-opacity duration-200 hover:bg-fg-1/5', off && 'opacity-30')}
        >
            <span className="flex flex-col items-center text-fg-3">
                <span className="h-4 leading-4">{e.home ? '' : '@'}</span>
                <TeamLogo tri={e.opp} size={26} />
            </span>
            <span className={cn('mx-px flex flex-col items-center justify-center rounded-[5px] leading-none', CHIP[e.outcome === 'W' && late ? 'OTW' : e.outcome])}>
                <b className={cn('font-bold leading-[15px]', late ? 'text-micro tracking-tighter' : 'text-[15px]')}>
                    {late ? e.extra ?? 'OT' : null}
                    {/* Three letters do not fit a phone's column: there its colour and the score say who won. */}
                    <span className={late ? '[@container(max-width:26.5rem)]:hidden' : undefined}>{e.outcome === 'W' ? 'W' : 'L'}</span>
                </b>
                <span className="mt-1 whitespace-nowrap font-semibold">
                    {e.gf}-{e.ga}
                </span>
            </span>
            <span className="flex items-center justify-center">{his ? <span data-his className={DOT} /> : null}</span>
            <span className="mx-px mb-0.5 flex items-center justify-center rounded-chip" style={{ background: heat ? `rgb(var(--text-1-rgb) / ${(heat * 0.24).toFixed(2)})` : undefined }}>
                {xg == null ? <span className="text-fg-3">—</span> : <span className={xg >= 0.5 ? 'font-bold text-fg-1' : 'text-fg-3'}>{Math.round(xg * 100)}</span>}
            </span>
            <span>{r ? <Pips goals={r.ppg} chances={r.ppo} tone="bg-pos" /> : null}</span>
            <span>{r ? <Pips goals={r.ppga} chances={r.pko} tone="bg-neg" hang /> : null}</span>
        </a>
    );
}

/** What a lane adds up to over the games counted. */
const Total = ({ name, children, sub, className }: { name: string; children: React.ReactNode; sub?: React.ReactNode; className?: string }) => (
    <span className={cn('flex flex-col justify-center pl-2 leading-none', className)}>
        <span className="sr-only">{name}</span>
        <b className="text-caption font-bold leading-4 text-fg-1">{children}</b>
        {sub ? <span className="text-micro leading-3 text-fg-3">{sub}</span> : null}
    </span>
);

/**
 * A team's last ten games, oldest on the left: whom it played, how it ended, how much of the expected goals were its
 * own, and every power play and penalty kill. The games the numbers above leave out (older than the window picked,
 * or another goalie's start in it) step back.
 */
function Strip({ p, side, m, outs }: { p: Prediction; side: Side; m: Matchup; outs: InjuryView[] | null }) {
    const s = p[side];
    const tri = s.team.triCode;
    const tired = teamChip(p, side);
    const { strip, counted, all } = m.sides[side];
    const filtered = m.spot.venue || m.spot.rest || m.spot.starter;
    const shown = strip ? [...strip].reverse() : [];
    const lit = shown.filter(e => counted!.includes(e));
    const window = m.last === 'all' ? shown.length : Math.min(m.last, shown.length);
    const his = lit.filter(e => entryStartedBy(e, s.goalie));
    const rows = lit.flatMap(e => (e.game ? [e.game.row] : []));
    const sum = (k: 'xgf' | 'xga' | 'ppg' | 'ppo' | 'ppga' | 'pko') => rows.reduce((t, r) => t + r[k], 0);
    const xg = share({ xgf: sum('xgf'), xga: sum('xga') });
    const kills = sum('pko') - sum('ppga');
    const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '');
    return (
        <div data-log={side} className="flex min-w-0 flex-col">
            <h4 className="flex h-9 items-center gap-2">
                <TeamLogo tri={tri} src={s.team.logoUrl} size={36} />
                <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline gap-2 leading-5">
                        <span className="font-display text-title font-bold uppercase leading-5 text-fg-1">{tri}</span>
                        {window ? (
                            <span className="flex items-baseline gap-1.5 whitespace-nowrap text-micro leading-5 text-fg-3">
                                {lit.length < window ? `${lit.length} of last ${window} ` : `Last ${window} `}
                                {lit.length ? <b className="text-body font-bold leading-5 tabular-nums text-fg-1">{fmtRecord(recordOfEntries(lit))}</b> : null}{' '}
                                {filtered ? <CutMark /> : null}
                                {lit.length ? <span className={lit.length < window ? 'hidden cq-md:inline' : undefined}>since {shortDate(lit[0].date)}</span> : null}
                            </span>
                        ) : null}
                        {tired || s.restDays != null ? (
                            <a href={termHref('rest') ?? undefined} title={tired?.title} className={cn('ml-auto whitespace-nowrap text-micro leading-5 hover:text-fg-1', tired ? 'font-bold text-warn' : 'text-fg-3')}>
                                {tired ? tired.label : `${s.restDays} ${s.restDays === 1 ? 'day' : 'days'} off`}
                            </a>
                        ) : null}
                    </span>
                    {s.goalie ? (
                        <span title={`The record with ${s.goalie}, tonight's starter, in net`} className="flex items-center gap-1.5 self-start whitespace-nowrap text-micro leading-4 text-fg-2">
                            <span className={DOT} />
                            <span className="sr-only">With </span>
                            {lastName(s.goalie)} {lit.length ? <b className="font-bold tabular-nums text-fg-1">{fmtRecord(recordOfEntries(his))}</b> : null}
                        </span>
                    ) : null}
                </span>
            </h4>
            <div className={cn('relative mt-1 flex', all?.length === 0 && 'h-10 overflow-hidden', !strip && 'animate-pulse rounded-control bg-surface-2')}>
                <div aria-hidden="true" className={cn(LANES, 'w-7 shrink-0 text-micro font-medium uppercase tracking-chip text-fg-2')}>
                    {shown.length ? (
                        <>
                            <span />
                            <span />
                            <span />
                            <span className="self-center normal-case tracking-normal">xG%</span>
                            <span className="flex items-end pb-1">PP</span>
                            <span className="pt-1">PK</span>
                        </>
                    ) : null}
                </div>
                <ol className="grid min-w-0 flex-1 grid-cols-10">
                    {shown.map((e, i) => (
                        <li key={e.key} style={i === 0 ? { gridColumnStart: GAMES + 1 - shown.length } : undefined} className="min-w-0">
                            <Game e={e} off={!lit.includes(e)} his={entryStartedBy(e, s.goalie)} />
                        </li>
                    ))}
                </ol>
                <div className={cn(LANES, 'w-[3.25rem] shrink-0 whitespace-nowrap tabular-nums')}>
                    {rows.length ? (
                        <>
                            <span />
                            <span />
                            <span />
                            <Total name="Expected goals share">{xg == null ? '—' : `${Math.round(xg * 100)}%`}</Total>
                            <Total name="Power play" sub={pct(sum('ppg'), sum('ppo'))}>
                                {sum('ppg')}/{sum('ppo')}
                            </Total>
                            <Total name="Penalties killed" sub={pct(kills, sum('pko'))}>
                                {kills}/{sum('pko')}
                            </Total>
                        </>
                    ) : null}
                </div>
                {shown.length ? <span aria-hidden="true" className="absolute inset-x-0 top-[9.625rem] h-px bg-line-strong" /> : null}
                {strip && !strip.length ? <p className="absolute inset-0 flex items-center justify-center text-caption text-fg-3">{all!.length ? 'No games like this' : 'No games yet'}</p> : null}
            </div>
            <p className="min-h-6 pt-1.5 text-caption leading-snug text-fg-2">
                {outs?.length ? (
                    <>
                        <span className="mr-1.5 text-micro font-medium uppercase tracking-chip text-fg-3">Out</span>
                        {outs.map((i, k) => (
                            <Fragment key={i.name}>
                                {k ? <span className="text-fg-3"> · </span> : null}
                                <span title={[i.status, i.detail, i.returnLabel ? `back ~${i.returnLabel}` : null].filter(Boolean).join(' · ')} className="whitespace-nowrap">
                                    {i.display}
                                </span>
                            </Fragment>
                        ))}
                    </>
                ) : null}
            </p>
        </div>
    );
}

/** Both teams' recent games, each over its own half. */
export function RecentGames({ p, m, outs }: { p: Prediction; m: Matchup; outs: Record<Side, InjuryView[]> | null }) {
    if (m.gamesFailed) return null;
    return (
        <section aria-label="Recent games" className="flex flex-col gap-3">
            <Heading>Recent games</Heading>
            <div className="grid grid-cols-1 gap-x-10 gap-y-4 cq-xl:grid-cols-2">
                {SIDES.map(side => (
                    <Strip key={side} p={p} side={side} m={m} outs={outs?.[side] ?? null} />
                ))}
            </div>
        </section>
    );
}

/** Meetings on the ribbon. */
export const MEETINGS = 5;
/** The lanes a meeting's block shares with the labels beside it: who won, the goalies, shots, power plays. */
const BOX = 'grid py-2.5 grid-rows-[5.5rem_2rem_1.25rem_1.25rem] cq-2xl:grid-rows-[3.5rem_1.25rem_1.25rem_1.25rem]';

/** Away's number and home's, each under its own crest, the better one bold. */
const Duel = ({ away, home, best }: { away: React.ReactNode; home: React.ReactNode; best: number }) => (
    <span className="grid grid-cols-2 items-center text-caption">
        <span className={best > 0 ? 'font-bold text-fg-1' : undefined}>{away}</span>
        <span className={best < 0 ? 'font-bold text-fg-1' : undefined}>{home}</span>
    </span>
);

/**
 * The last games between the two on one ribbon, oldest on the left: a block per game in the colour of whoever won it,
 * then what the score leaves out: who was in net, the shots and the power plays.
 */
export function Meetings({ p, rows, none }: { p: Prediction; rows: Meeting[] | null; none: string }) {
    const away = p.away.team.triCode;
    const home = p.home.team.triCode;
    const colors = clashSafePair(away, home);
    /** Bold when tonight's starter was in net then too. */
    const goalie = (starter: string, tonight: string | null) => <span className={cn('truncate', entryStartedBy({ starter }, tonight) && 'font-bold text-fg-1')}>{lastName(starter)}</span>;
    const power = (goals: number, of: number) => (
        <>
            <span className={goals ? 'font-bold text-pos' : undefined}>{goals}</span>/{of}
        </>
    );
    return (
        <section aria-label="Meetings" data-log="meetings" className="flex min-w-0 flex-col gap-3">
            <Heading>Meetings</Heading>
            {rows && !rows.length ? (
                <p className="py-2 text-center text-caption text-fg-3">{none}</p>
            ) : (
                <div className={cn('flex', !rows && 'animate-pulse rounded-card bg-surface-2')}>
                    <div aria-hidden="true" className={cn(BOX, 'w-8 shrink-0 items-center text-micro font-medium uppercase tracking-chip text-fg-2', !rows && 'invisible')}>
                        <span />
                        <span>G</span>
                        <span>SOG</span>
                        <span>PP</span>
                    </div>
                    <ol className="grid min-w-0 flex-1 grid-cols-5 gap-0.5 overflow-hidden rounded-card">
                        {[...(rows ?? [])].reverse().map(m => {
                            const won = m.gf > m.ga;
                            const venue = m.home ? away : home;
                            const b = m.box;
                            const words = [
                                `${shortDate(m.date)} ${shortSeason(seasonOfGameId(m.id))} at ${venue}: ${away} ${m.gf}, ${home} ${m.ga}${m.extra ? ` in ${m.extra}` : ''}`,
                                ...(b ? [`${b.starter} and ${b.oppStarter} in net`, `shots ${b.sf} to ${b.sa}`, `power plays ${b.ppg} for ${b.ppo} and ${b.ppga} for ${b.pko}`, `expected goals ${b.xgf.toFixed(1)} to ${b.xga.toFixed(1)}`] : []),
                            ];
                            const crest = (tri: string, lit: boolean) => (
                                <>
                                    <TeamLogo tri={tri} size={28} className={cn('mx-auto cq-2xl:hidden', !lit && 'opacity-30')} />
                                    <TeamLogo tri={tri} size={44} className={cn('mx-auto hidden cq-2xl:block', !lit && 'opacity-30')} />
                                </>
                            );
                            return (
                                <li key={m.id} data-won={won ? 'away' : 'home'} className="min-w-0" style={{ background: `color-mix(in srgb, ${colors[won ? 'away' : 'home']} 30%, transparent)` }}>
                                    <a
                                        href={`/games/${m.id}`}
                                        title={words.join('\n')}
                                        aria-label={words.join(', ')}
                                        className={cn(BOX, 'text-center text-micro leading-[14px] tabular-nums text-fg-1/80 transition-colors hover:bg-fg-1/5 focus-visible:outline-offset-[-2px]')}
                                    >
                                        <span className="grid grid-cols-2 content-start items-center cq-2xl:grid-cols-[1fr_auto_1fr]">
                                            <span>{crest(away, won)}</span>
                                            <span className="order-last col-span-2 flex flex-col items-center whitespace-nowrap cq-2xl:order-none cq-2xl:col-span-1">
                                                <span className="flex items-center gap-1 text-title font-bold leading-6 text-fg-1">
                                                    <span>
                                                        <span className={won ? undefined : 'opacity-60'}>{m.gf}</span>-<span className={won ? 'opacity-60' : undefined}>{m.ga}</span>
                                                    </span>
                                                    {m.extra ? <span className="rounded-chip bg-fg-1 px-1 text-micro leading-[15px] text-bg">{m.extra}</span> : null}
                                                </span>
                                                <span className="cq-max-sm:tracking-tight">
                                                    {shortDate(m.date)} &rsquo;{m.date.slice(2, 4)}
                                                </span>
                                                <span>@{venue}</span>
                                            </span>
                                            <span>{crest(home, !won)}</span>
                                        </span>
                                        {b ? (
                                            <>
                                                <span className="grid grid-cols-1 items-center cq-2xl:grid-cols-2">
                                                    {goalie(b.starter, p.away.goalie)}
                                                    {goalie(b.oppStarter, p.home.goalie)}
                                                </span>
                                                <Duel away={b.sf} home={b.sa} best={b.sf - b.sa} />
                                                <Duel away={power(b.ppg, b.ppo)} home={power(b.ppga, b.pko)} best={0} />
                                            </>
                                        ) : null}
                                    </a>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
        </section>
    );
}
