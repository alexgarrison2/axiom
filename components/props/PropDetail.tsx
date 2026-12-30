import * as React from 'react';
import { Segmented } from '@/components/ui/segmented';
import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import { Allows } from './Allows';
import { HitRates, Usage } from './BarBoard';
import { HeatCell } from './cells';
import { CutMark, Cuts } from './Cuts';
import { GameTape } from './GameTape';
import { Unit } from './Lineup';
import { GoalieHead, Matchup } from './Matchup';
import { Meetings } from './Meetings';
import { Starts } from './Starts';
import {
    american,
    cutGames,
    edge,
    fairAmerican,
    fromBoard,
    fromLog,
    inCut,
    isThin,
    isWindow,
    pct,
    rateOf,
    seasonStart,
    shortDate,
    spotRate,
    tapeTotals,
    unitsFor,
    type Category,
    type Cut,
    type Game,
    type Line,
    type PropPlayer,
    type PropsDetailDoc,
    type PropsDoc,
    type Row,
    type Spot,
    type Window,
} from './model';
import { useSkaterLog } from './use-skater-log';

/** No situation picked: all his games. */
const EVERY: Cut[] = [];

interface Stat {
    label: string;
    v: string;
    tone?: 'hit' | 'model';
    /** Its mark on the tape: the solid pucks, those and the hollow ones that did not count, or the assists. */
    mark?: 'solid' | 'all' | 'assist';
    /** Read in one breath with the next stat ("2 G on 2.2 xG"). */
    on?: Stat;
}

const dec = (v: number | null | undefined, digits = 1) => (v == null ? '—' : v.toFixed(digits));
const xgText = (v: number) => v.toFixed(2).replace(/^0(?=\.)/, '');

/** A game in the readout: the category's own count first, then what drives it. */
function gameStats(cat: Category, line: Line, { r, xg: chances, pp, ppg }: Game): Stat[] {
    const tone = cat.value(r) >= line.k ? 'hit' : undefined;
    const sog: Stat = { label: 'SOG', v: String(r[6]) };
    const att: Stat = { label: 'Att', v: r[9] == null ? '—' : String(r[9]) };
    const g: Stat = { label: 'G', v: String(r[4]) };
    const a: Stat = { label: 'A', v: String(r[5]) };
    const pts: Stat = { label: 'PTS', v: String(r[4] + r[5]) };
    const xg: Stat = { label: 'xG', v: chances == null ? '—' : xgText(chances), tone: 'model' };
    const ice: Stat[] = [
        { label: 'TOI', v: dec(r[3]) },
        { label: 'PP', v: dec(pp) },
    ];
    switch (cat.key) {
        case 'sog':
            return [{ ...sog, tone }, att, g, a, xg, ...ice];
        case 'g':
            return [{ ...g, tone }, xg, sog, att, ...ice];
        case 'pts':
            return [{ ...pts, tone }, g, a, xg, ...ice];
        case 'a':
            return [{ ...a, tone }, pts, ...ice];
        case 'ppp':
            return [{ label: 'PPP', v: String(r[7]), tone }, ...(ppg == null ? [] : [{ label: 'G', v: String(ppg) }, { label: 'A', v: String(r[7] - ppg) }]), ...ice];
    }
}

/** A stretch of games in the readout: volume per game, scoring as totals. */
function stretchStats(cat: Category, games: Game[]): Stat[] {
    const t = tapeTotals(games);
    const sog: Stat = { label: 'SOG', v: dec(t.sog), mark: cat.key === 'sog' ? 'solid' : cat.key === 'g' ? 'all' : undefined };
    const att: Stat = { label: 'Att', v: dec(t.att), mark: cat.key === 'sog' ? 'all' : undefined };
    const goals: Stat = { label: 'G', v: String(t.xg?.g ?? t.g), mark: cat.key === 'g' || cat.key === 'pts' ? 'solid' : undefined, on: t.xg ? { label: 'xG', v: t.xg.xg.toFixed(1), tone: 'model' } : undefined };
    const a: Stat = { label: 'A', v: String(t.a), mark: cat.key === 'pts' ? 'assist' : undefined };
    const pts: Stat = { label: 'PTS', v: String(t.g + t.a) };
    const ice: Stat[] = [
        { label: 'TOI', v: dec(t.toi) },
        { label: 'PP', v: dec(t.pp) },
    ];
    switch (cat.key) {
        case 'sog':
            return [sog, att, goals, ...ice];
        case 'g':
            return [goals, sog, att, ...ice];
        case 'pts':
            return [pts, goals, a, ...ice];
        case 'a':
            return [a, pts, ...ice];
        case 'ppp':
            return [{ label: 'PPP', v: String(t.ppp) }, ...(t.ppg == null ? [] : [{ label: 'G', v: String(t.ppg), mark: 'solid' as const }, { label: 'A', v: String(t.ppp - t.ppg), mark: 'assist' as const }]), ...ice];
    }
}

/** A stat's mark on the tape, so the readout is its legend too. */
const Mark = ({ kind }: { kind: 'solid' | 'all' | 'assist' }) => (
    <svg aria-hidden="true" width={12} height={kind === 'all' ? 16 : 7} className={cn('mr-1.5 inline-block', kind === 'all' ? 'align-[-3px]' : 'align-[1px]')}>
        {kind === 'all' ? <rect x={0.5} y={0.5} width={11} height={6} rx={2} className="fill-none stroke-fg-3" /> : null}
        <rect y={kind === 'all' ? 9 : 0} width={12} height={7} rx={2} className={kind === 'assist' ? 'fill-[var(--assist)]' : 'fill-brand'} />
    </svg>
);

const Num = ({ s }: { s: Stat }) => (
    <>
        <b className={cn('text-body-sm font-bold tracking-normal', s.tone === 'hit' ? 'text-brand' : s.tone === 'model' ? 'text-model' : 'text-fg-1')}>{s.v}</b> <span className={cn(s.label === 'xG' && 'normal-case')}>{s.label}</span>
    </>
);

/** The line of numbers over a tape. It keeps its place and height, whatever it reads. */
function Readout({ lead, stats, className }: { lead: React.ReactNode; stats: Stat[]; className?: string }) {
    return (
        <p className={cn('flex flex-wrap content-center items-center gap-x-3.5 text-micro font-medium uppercase tracking-chip text-fg-3', className)}>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-fg-1">{lead}</span>
            {stats.map(s => (
                <span key={s.label} className="whitespace-nowrap">
                    {s.mark ? <Mark kind={s.mark} /> : null}
                    <Num s={s} />
                    {s.on ? (
                        <>
                            {' '}
                            on <Num s={s.on} />
                        </>
                    ) : null}
                </span>
            ))}
        </p>
    );
}

const gameLead = ({ r }: Game) => (
    <>
        {shortDate(r[0])} <span className="text-fg-3">{r[2] ? 'vs' : '@'}</span> <TeamLogo tri={r[1]} size={22} /> {r[1]}
    </>
);

function Section({ title, aside, children, className }: { title: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
    return (
        <section className={cn('min-w-0', className)}>
            <h3 className="label mb-1.5 flex min-h-6 items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">{title}</span>
                {aside}
            </h3>
            {children}
        </section>
    );
}

const Edge = ({ e }: { e: number | null }) =>
    e == null ? <span className="text-fg-disabled">—</span> : <span className={cn('font-semibold', e > 0 ? 'text-pos' : e < 0 ? 'text-neg' : 'text-fg-2')}>{`${e > 0 ? '+' : e < 0 ? '−' : ''}${Math.abs(e * 100).toFixed(1)}`}</span>;

/** Every line in the category: hit rates on the board's cyan wash, over the games picked, then the prices. */
function Lines({ p, cat, line, games, cuts, seasons }: { p: PropPlayer; cat: Category; line: Line; games: Game[] | null; cuts: Cut[]; seasons: { cur: string; prev: string } }) {
    const th = 'pb-1 text-center font-medium';
    const cell = (l: Line, spot: Spot, title: string) => {
        const r = spotRate(spot, p, cat, l, games, cuts);
        const v = pct(r);
        return (
            <td className="p-px" title={r?.n ? `${title}: ${r.hits} of ${r.n}` : undefined}>
                {r == null || v == null ? <span className="flex h-9 items-center justify-center text-fg-disabled">—</span> : <HeatCell lit={isThin(r) ? null : v / cat.full} value={`${Math.round(v * 100)}%`} className="h-9" />}
            </td>
        );
    };
    return (
        <table className="w-full table-fixed text-caption tabular-nums">
            <thead>
                <tr className="text-micro uppercase text-fg-3">
                    <th scope="col" className="w-[11%] pb-1 text-left font-medium">
                        <span className="sr-only">{cat.stat}</span>
                    </th>
                    <th scope="col" className={th}>
                        L5
                    </th>
                    <th scope="col" className={th}>
                        L10
                    </th>
                    <th scope="col" className={th}>
                        L20
                    </th>
                    <th scope="col" className={th}>
                        {seasons.cur}
                    </th>
                    <th scope="col" className={th}>
                        {seasons.prev}
                    </th>
                    <th scope="col" className="w-[13%] pb-1 text-right font-medium">
                        Fair
                    </th>
                    <th scope="col" className="w-[12%] pb-1 text-right font-medium">
                        Book
                    </th>
                    <th scope="col" className="w-[12%] pb-1 text-right font-medium">
                        Edge
                    </th>
                </tr>
            </thead>
            <tbody>
                {cat.lines.map(l => {
                    const b = p.book?.[l.key];
                    const f = p.fair?.[l.key];
                    const on = l.key === line.key;
                    return (
                        <tr key={l.key} className={cn(on && 'bg-fg-1/5')}>
                            <th scope="row" aria-current={on || undefined} className={cn('rounded-l-chip pl-1 text-left font-semibold uppercase', on ? 'text-brand' : 'text-fg-2')}>
                                {cat.lines.length > 1 ? l.label : '1+'}
                            </th>
                            {cell(l, 'l5', 'Last 5')}
                            {cell(l, 'l10', 'Last 10')}
                            {cell(l, 'l20', 'Last 20')}
                            {cell(l, 'cur', seasons.cur)}
                            {cell(l, 'prev', seasons.prev)}
                            <td className="text-right text-model" title={f != null ? `${Math.round(f * 100)}%` : undefined}>
                                {fairAmerican(f)}
                            </td>
                            <td className={cn('text-right', b ? 'text-fg-1' : 'text-fg-disabled')}>{american(b?.over)}</td>
                            <td className="rounded-r-chip pr-1 text-right">
                                <Edge e={edge(p, l)} />
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

export interface PropDetailProps {
    r: Row;
    cat: Category;
    doc: PropsDoc;
    /** props_detail.json, which every opened row shares; undefined while it loads, null when it failed. */
    shared: PropsDetailDoc | null | undefined;
    seasons: { cur: string; prev: string };
}

/**
 * The opened row, read against one line. The situations on top pick his games: they stack up to the
 * line, his projection for tonight closing the row, and set the hit rates beside them. Then what the
 * opponent gives up, every line's prices, his games against that opponent and the units he skates with.
 */
export function PropDetail({ r, cat, doc, shared, seasons }: PropDetailProps) {
    const { p } = r;
    // The board's line until another is picked here; a change on the board takes over again.
    const [pick, setPick] = React.useState<{ from: Line; line: Line } | null>(null);
    const line = pick?.from === r.line ? pick.line : r.line;
    // Likewise the board's "Like tonight" until games are picked here.
    const liked = r.cuts != null;
    const [picked, setPicked] = React.useState<{ liked: boolean; cuts: Cut[] } | null>(null);
    const cuts = picked?.liked === liked ? picked.cuts : (r.cuts ?? EVERY);
    const setCuts = (cuts: Cut[]) => setPicked({ liked, cuts });
    const [pinned, setPinned] = React.useState<Window | null>(null);
    const [pointed, setPointed] = React.useState<Spot | null>(null);
    const [at, setAt] = React.useState<number | null>(null);

    // What the board knows until every game of his is in; nothing else can be picked before that.
    const rows = useSkaterLog(p.id, doc.generated_at);
    const current = seasonStart(doc.slate_date);
    const all = React.useMemo(() => (rows ? fromLog(rows, current) : null), [rows, current]);
    const recent = (all ?? fromBoard(p)).slice(-20);
    const games = !cuts.length ? recent : all ? cutGames(all, cuts, p.opp).slice(-20) : fromBoard(r.seen);
    const known = !all && cuts.length ? r.seen : p;
    const loading = rows === undefined;

    const byId = new Map(doc.players.map(x => [x.id, x]));
    const units = unitsFor(p, shared?.lineups?.[p.team], doc.players);
    const together = shared?.units?.[p.team];
    const game = p.game != null ? doc.games.find(g => g.id === p.game) : null;
    const proj = p.proj?.[cat.key];
    const met = all && p.opp ? cutGames(all, ['vs'], p.opp) : [];
    const meetings = p.vs?.n ?? 0;

    // The hit rate pointed at, or the window pinned, picks its games out of the tape.
    const spot = pointed ?? pinned;
    const fits = (g: Game, i: number) => (!spot ? true : isWindow(spot) ? i >= games.length - Number(spot.slice(1)) : inCut(g, spot, p.opp));
    const lit = spot && games.some(fits) && !games.every(fits) ? fits : null;
    const stretch = lit ? games.filter(lit) : games;
    const over = rateOf(stretch, cat, line);
    const named: Partial<Record<Spot, string>> = { cur: seasons.cur, prev: seasons.prev, home: 'home', road: 'road', vs: `vs ${p.opp}` };
    const lead = (
        <span>
            <b className="text-body-sm font-bold tracking-normal text-brand">{over.hits}</b> of {lit && spot && named[spot] ? `${over.n} ${named[spot]}` : `last ${over.n}`}
        </span>
    );
    const many = cat.lines.length > 1;
    // On phones what the opponent gives up comes ahead of these, whichever column it stands in on a wide screen.
    const later = 'cq-max-lg:order-1';
    const allows = p.opp ? <Allows p={p} cat={cat} doc={doc} shared={shared} season={seasons.cur} /> : null;
    const goalie = game?.goalies?.[p.home ? 'away' : 'home'];
    const nights = goalie ? shared?.starts?.goalies[goalie.name] : null;
    const matchup = (className: string) =>
        game ? (
            <div className={cn(later, className)}>
                <Matchup game={game} />
            </div>
        ) : null;
    const starts =
        game && p.opp ? (
            <Section
                className={later}
                title={goalie ? <GoalieHead tri={p.opp} g={goalie} /> : 'Goalie not posted'}
                aside={nights?.length ? <span className="shrink-0">{nights.length > 1 ? `Last ${nights.length} starts` : '1 start'}</span> : null}
            >
                {!goalie ? null : nights?.length ? (
                    <Starts rows={nights} current={current} />
                ) : shared === undefined ? (
                    <div className="h-[303px] animate-pulse rounded-control bg-surface-3/60" />
                ) : (
                    <p className="text-caption text-fg-3">{nights ? 'No NHL starts on record' : 'Unavailable'}</p>
                )}
            </Section>
        ) : null;
    const describe = (g: Game) =>
        gameStats(cat, line, g)
            .map(s => `${s.v} ${s.label}`)
            .join(', ');

    return (
        <div className="grid gap-x-8 gap-y-6 p-4 text-body-sm cq-lg:grid-cols-2 cq-lg:p-5 cq-4xl:grid-cols-[minmax(0,1fr)_25rem] cq-4xl:grid-rows-[auto_1fr]">
            <div className="flex min-w-0 flex-col gap-3 cq-lg:col-span-2 cq-4xl:col-span-1">
                <Cuts
                    p={p}
                    game={game}
                    games={all}
                    cuts={cuts}
                    onCuts={next => {
                        setCuts(next);
                        setAt(null);
                    }}
                    seasons={seasons}
                />
                <div className="flex min-w-0 flex-col gap-2 cq-lg:flex-row cq-lg:items-center cq-lg:gap-5">
                    {many ? (
                        <Segmented
                            label="Line"
                            size="sm"
                            options={cat.lines.map(l => ({ value: l.key, label: l.label }))}
                            value={line.key}
                            onChange={key => setPick({ from: r.line, line: cat.lines.find(l => l.key === key) ?? r.line })}
                            className="shrink-0 cq-max-lg:flex cq-max-lg:w-full"
                            optionClassName="cq-max-lg:flex-1 px-2.5"
                        />
                    ) : null}
                    <Readout className="min-h-[42px] min-w-0" lead={at != null && games[at] ? gameLead(games[at]) : lead} stats={at != null && games[at] ? gameStats(cat, line, games[at]) : stretchStats(cat, stretch)} />
                </div>
                {games.length ? (
                    <GameTape games={games} usual={recent} cat={cat} line={line} tonight={p.opp && proj != null ? { opp: p.opp, home: !!p.home, proj } : null} lit={lit} at={at} onAt={setAt} describe={describe} />
                ) : (
                    <p className="text-caption text-fg-3">No games logged</p>
                )}
            </div>

            {/* Every stat keeps every block in the same place. */}
            <div className="flex min-w-0 flex-col gap-5 cq-max-lg:contents cq-4xl:col-start-2 cq-4xl:row-span-2 cq-4xl:row-start-1 cq-4xl:border-l cq-4xl:border-line cq-4xl:pl-8">
                <HitRates p={known} cat={cat} line={line} games={all} loading={loading} cuts={cuts} onCuts={setCuts} pinned={pinned} onPin={setPinned} onPoint={setPointed} seasons={seasons} />
                <Usage games={recent} cat={cat} loading={loading} />
                {matchup('cq-lg:cq-max-4xl:hidden')}
                {starts}
            </div>

            <div className="grid min-w-0 content-start gap-x-8 gap-y-6 cq-max-lg:contents cq-4xl:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-6 cq-max-lg:contents">
                    {/* Between a phone and a wide screen it stands here, which evens out the two columns. */}
                    {matchup('hidden cq-lg:cq-max-4xl:block')}
                    {/* A single line's rates are the hit rates again, so a phone goes without. */}
                    <Section
                        className={cn(later, !many && 'cq-max-lg:hidden')}
                        title={
                            <>
                                {many ? 'Lines' : 'Line'} {cuts.length ? <CutMark /> : null}
                            </>
                        }
                    >
                        <Lines p={known} cat={cat} line={line} games={all} cuts={cuts} seasons={seasons} />
                    </Section>
                    {allows}
                </div>
                {p.opp ? (
                    <Section
                        className={later}
                        title={
                            <>
                                vs <TeamLogo tri={p.opp} size={22} /> {p.opp}
                            </>
                        }
                        aside={met.length > 10 ? <span>Last 10 of {met.length}</span> : null}
                    >
                        {!meetings ? (
                            <p className="text-caption text-fg-3">No meetings on record</p>
                        ) : met.length ? (
                            <Meetings games={met.slice(-10)} cat={cat} line={line} />
                        ) : loading ? (
                            <div className="animate-pulse rounded-control bg-surface-3/60" style={{ height: 20 + meetings * 24 }} />
                        ) : (
                            <p className="text-caption text-fg-3">Unavailable</p>
                        )}
                    </Section>
                ) : null}
            </div>

            <Section title="Lineup" className="[container-type:inline-size] cq-max-lg:order-1 cq-lg:col-span-2">
                {units.ev.length || units.pp.length ? (
                    <div className="flex flex-col gap-5 cq-lg:flex-row cq-lg:gap-10">
                        {units.ev.length ? <Unit tag={p.unit ?? ''} moved={p.move} rows={units.ev} stats={together?.[(p.unit ?? '').toLowerCase()]} p={p} byId={byId} cat={cat} line={line} /> : null}
                        {units.pp.length ? <Unit tag={`PP${p.pp}`} rows={units.pp} stats={together?.[`pp${p.pp}`]} p={p} byId={byId} cat={cat} line={line} /> : null}
                    </div>
                ) : (
                    <p className="text-caption text-fg-3">Not on a posted line</p>
                )}
            </Section>
            {rows === null || shared === null ? <p className="text-micro text-fg-3 cq-max-lg:order-1 cq-lg:col-span-2">Some detail unavailable. Try again after the next hourly update.</p> : null}
        </div>
    );
}

export default PropDetail;
