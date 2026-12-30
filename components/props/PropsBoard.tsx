'use client';

import * as React from 'react';
import { FilterChip } from '@/components/ui/filter-chip';
import { Input } from '@/components/ui/input';
import { LocalTime } from '@/components/ui/local-time';
import { PageHeading } from '@/components/ui/page-heading';
import { ScrollRegion } from '@/components/ui/scroll-region';
import { Segmented } from '@/components/ui/segmented';
import { SortHeader } from '@/components/ui/sort-header';
import { TeamLogo } from '@/components/views/TeamLogo';
import { CELL_BG } from '@/components/teams-table/table-style';
import { shortSeason } from '@/components/nav-items';
import { SEASON_ID } from '@/lib/season';
import { cn } from '@/lib/utils';
import { prevSeasonId } from '@/utils/team-stats/season';
import { EdgeValue, HeatCell } from './cells';
import { cutLabel, cutName } from './Cuts';
import { HitTape } from './HitTape';
import {
    CATEGORIES,
    DEFAULT_FILTER,
    FIRST_DIR,
    american,
    buildRows,
    categoryOf,
    defaultSort,
    fairAmerican,
    filterRows,
    isThin,
    onlyGame,
    pct,
    shortName,
    sortRows,
    tonightCuts,
    type Category,
    type CategoryKey,
    type Cut,
    type Against,
    type Filter,
    type LikeTonightDoc,
    type LineChoice,
    type PropGame,
    type PropPlayer,
    type PropsDetailDoc,
    type PropsDoc,
    type Rate,
    type Row,
    type SortKey,
    type View,
} from './model';
import { PropDetail } from './PropDetail';

const PAGE = 50;
const NONE: ReadonlySet<number> = new Set();
const SRC = '/data/props.json';
/** What the opened rows share, fetched on the first open. */
const DETAIL_SRC = '/data/props_detail.json';
/** Everyone's games like tonight's (app/props/like-tonight), fetched when first asked for. */
const LIKE_SRC = '/props/like-tonight';
/** "26-27" / "25-26" */
const seasons = { cur: shortSeason(SEASON_ID), prev: shortSeason(prevSeasonId(SEASON_ID)) };

/** From one game's board to the next one's: the data, and the stat, line and games picked. */
const kept: { board: PropsDoc | null; cat: CategoryKey; choice: LineChoice; liked: boolean } = { board: null, cat: 'sog', choice: 'book', liked: false };

export interface PropsBoardProps {
    /** Server-read slate so the game rail paints before the full board loads. */
    games?: PropGame[];
    slateDate?: string | null;
    /** Only this game's skaters, in its matchup card: no page heading, game rail, search or opponent column. */
    game?: number;
    /** The controls and the column labels stay on screen while the rows scroll. */
    sticky?: boolean;
}

/** Hit-rate cell: the percentage on a cyan wash whose strength is the rate (one hue, no traffic light), over the market's own range. */
function RateCell({ r, cat, title, className }: { r: Rate; cat: Category; title: string; className?: string }) {
    const p = pct(r);
    if (p == null) return <td className={cn(CELL_BG, 'h-11 border-b border-line px-1 text-center text-fg-disabled', className)}>—</td>;
    return (
        <td className={cn(CELL_BG, 'h-11 border-b border-line px-1 text-center', className)} title={`${title}: ${r.hits} of ${r.n}`}>
            <HeatCell lit={isThin(r) ? null : p / cat.full} value={`${Math.round(p * 100)}%`} sub={`${r.hits}/${r.n}`} className="mx-auto h-8 w-11 cq-max-xl:w-10 cq-lg:w-12" />
        </td>
    );
}

function UnitChip({ unit, pp, move }: Pick<PropPlayer, 'unit' | 'pp' | 'move'>) {
    if (!unit && !pp) return null;
    return (
        <span className="inline-flex shrink-0 items-center gap-1 text-micro uppercase">
            {unit ? (
                <span className={cn('inline-flex items-center gap-0.5 rounded-chip leading-4 cq-lg:border cq-lg:px-1', move === 'up' ? 'border-warn/60 text-warn' : 'border-line text-fg-3')}>
                    {unit}
                    {move === 'up' || move === 'down' ? (
                        <svg viewBox="0 0 8 8" className="h-2 w-2" aria-label={move === 'up' ? 'moved up the lineup' : 'moved down the lineup'}>
                            <path d={move === 'up' ? 'M4 1.5 7 6H1z' : 'M4 6.5 1 2h6z'} fill="currentColor" />
                        </svg>
                    ) : null}
                </span>
            ) : null}
            {pp ? <span className={cn('rounded-chip leading-4 cq-lg:border cq-lg:px-1', pp === 1 ? 'border-brand/50 text-brand' : 'border-line text-fg-3')}>PP{pp}</span> : null}
        </span>
    );
}

/** What the opponent's rank counts, by category: always against the skater's own position group. */
const OPP_TITLE: Record<CategoryKey, string> = {
    sog: 'Opponent, and its rank in shots allowed to his position (F or D) this season: 1 = most',
    g: 'Opponent, and its rank in goals allowed to his position (F or D) this season: 1 = most',
    pts: 'Opponent, and its rank in points allowed to his position (F or D) this season: 1 = most',
    a: 'Opponent, and its rank in assists allowed to his position (F or D) this season: 1 = most',
    ppp: 'Opponent, and its penalty kill rank this season: 1 = best',
};

/** The opponent's rank and what it ranks, amber when it is one of the eight softest matchups. */
function AgainstRank({ a }: { a: Against }) {
    const soft = a.soft <= 8;
    return (
        <span className={cn('whitespace-nowrap text-micro', soft ? 'font-semibold text-warn' : 'text-fg-3')} title={`${a.stat === 'pk' ? `Kills ${a.value.toFixed(1)}% of penalties` : `Allows ${a.value} per game to ${a.group === 'D' ? 'defencemen' : 'forwards'}`}${soft ? ': a soft matchup' : ''}`}>
            #{a.rank} <span className="font-normal text-fg-3">{a.stat === 'pk' ? 'PK' : `to ${a.group}`}</span>
        </span>
    );
}

/** What makes a game like tonight's, once for both teams of one game (the whole slate says it on every row): white, and cyan while only such games count. */
function Alike({ game, on }: { game: PropGame; on: boolean }) {
    const sides = [game.away, game.home].map((tri, home) => ({ tri, cuts: tonightCuts({ home }, game) }));
    const own = (c: Cut) => c === 'home' || c === 'road' || c === 'b2b';
    return (
        <p className={cn('flex items-center gap-1.5 cq-max-lg:hidden', on ? 'text-brand' : 'text-fg-1')}>
            {sides.map(({ tri, cuts }) => (
                <React.Fragment key={tri}>
                    <TeamLogo tri={tri} size={18} /> {cuts.filter(own).map(c => cutName(c)).join(' ')}
                </React.Fragment>
            ))}
            {sides[0].cuts.filter(c => !own(c)).map(c => ` · ${cutName(c)}`)}
        </p>
    );
}

function gameLabel(g: PropGame) {
    return `${g.away} @ ${g.home}`;
}

export default function PropsBoard({ games: serverGames = [], slateDate, game, sticky = true }: PropsBoardProps) {
    const one = game != null;
    const [board, setBoard] = React.useState<PropsDoc | null>(one ? kept.board : null);
    const doc = React.useMemo(() => (board && game != null ? onlyGame(board, game) : board), [board, game]);
    const [failed, setFailed] = React.useState(false);
    const hasSlate = serverGames.length > 0;
    const [view, setView] = React.useState<View>(hasSlate || one ? 'tonight' : 'league');
    const [catKey, setCatKey] = React.useState<CategoryKey>(one ? kept.cat : 'sog');
    const [choice, setChoice] = React.useState<LineChoice>(one ? kept.choice : 'book');
    const [filter, setFilter] = React.useState<Filter>(DEFAULT_FILTER);
    const [sort, setSort] = React.useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null);
    const [shown, setShown] = React.useState(PAGE);
    /** Opened rows. One never shuts another: the row just tapped would jump by the other's height. */
    const [open, setOpen] = React.useState<ReadonlySet<number>>(NONE);
    // undefined = not loaded yet, null = failed.
    const [detail, setDetail] = React.useState<PropsDetailDoc | null | undefined>(undefined);
    const detailRequested = React.useRef(false);
    /** "Like tonight": the tape and the hit rates count only games like tonight's. */
    const [liked, setLiked] = React.useState(one && kept.liked);
    const [likeDoc, setLikeDoc] = React.useState<LikeTonightDoc | null | undefined>(undefined);
    const searchId = React.useId();
    const rootRef = React.useRef<HTMLDivElement>(null);
    const barRef = React.useRef<HTMLDivElement>(null);
    // The table's visible width (an opened row's detail pins to it), and no start fade over the names while they are pinned.
    const [narrow, setNarrow] = React.useState(false);
    const viewRO = React.useRef<ResizeObserver | null>(null);
    const regionRef = React.useCallback((el: HTMLDivElement | null) => {
        viewRO.current?.disconnect();
        if (!el || typeof ResizeObserver === 'undefined') return;
        viewRO.current = new ResizeObserver(() => {
            rootRef.current?.style.setProperty('--props-view-w', `${el.clientWidth}px`);
            setNarrow(el.clientWidth < 970);
        });
        viewRO.current.observe(el);
    }, []);

    // The column labels pin under the sticky control bar on wide screens; track its height.
    React.useEffect(() => {
        const bar = barRef.current;
        const root = rootRef.current;
        if (!bar || !root || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(() => root.style.setProperty('--props-bar-h', `${bar.offsetHeight}px`));
        ro.observe(bar);
        return () => ro.disconnect();
    }, []);

    React.useEffect(() => {
        let alive = true;
        fetch(SRC)
            .then(r => (r.ok ? (r.json() as Promise<PropsDoc>) : Promise.reject(new Error(String(r.status)))))
            .then(d => alive && setBoard(was => (was?.generated_at === d.generated_at ? was : d)))
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, []);

    React.useEffect(() => {
        if (one) Object.assign(kept, { board, cat: catKey, choice, liked });
    }, [one, board, catKey, choice, liked]);

    React.useEffect(() => {
        if (!open.size || detailRequested.current) return;
        detailRequested.current = true;
        // Stamped with the board's build so a cached detail file never pairs with a newer board.
        fetch(doc ? `${DETAIL_SRC}?v=${encodeURIComponent(doc.generated_at)}` : DETAIL_SRC)
            .then(r => (r.ok ? (r.json() as Promise<PropsDetailDoc>) : Promise.reject(new Error(String(r.status)))))
            .then(d => setDetail(d))
            .catch(() => {
                // A failed load is not final: the next row opened tries again.
                detailRequested.current = false;
                setDetail(null);
            });
    }, [open, doc]);

    React.useEffect(() => {
        if (!liked || !doc || likeDoc) return;
        let alive = true;
        fetch(`${LIKE_SRC}?v=${encodeURIComponent(doc.generated_at)}`)
            .then(r => (r.ok ? (r.json() as Promise<LikeTonightDoc>) : Promise.reject(new Error(String(r.status)))))
            // A page left open overnight would get the next day's.
            .then(d => (d.slate_date === doc.slate_date ? d : Promise.reject(new Error('another slate'))))
            .then(d => alive && setLikeDoc(d))
            .catch(() => {
                if (!alive) return;
                setLikeDoc(null);
                setLiked(false);
            });
        return () => {
            alive = false;
        };
    }, [liked, doc, likeDoc]);

    const cat = categoryOf(catKey);
    const games = doc?.games ?? serverGames;
    const like = (liked && view === 'tonight' && likeDoc) || null;
    const waiting = liked && view === 'tonight' && !like;
    const allRows = React.useMemo(() => (doc ? buildRows(doc, view, cat, choice, like) : []), [doc, view, cat, choice, like]);
    const sortKey = sort?.key ?? defaultSort(allRows);
    const sortDir = sort?.dir ?? 'desc';
    const rows = React.useMemo(() => sortRows(filterRows(allRows, filter), sortKey, sortDir), [allRows, filter, sortKey, sortDir]);
    const visible = rows.slice(0, shown);
    const priced = view === 'tonight' && allRows.some(r => r.imp != null);
    const boostCount = allRows.filter(r => r.boost).length;

    const update = (patch: Partial<Filter>) => {
        setFilter(f => ({ ...f, ...patch }));
        setShown(PAGE);
    };
    const pickCategory = (k: CategoryKey) => {
        setCatKey(k);
        setChoice(k === 'sog' ? 'book' : categoryOf(k).lines[0].key);
        if (k !== 'pts' && k !== 'a' && filter.boost) update({ boost: false });
        setOpen(NONE);
        setShown(PAGE);
    };
    const onSort = (key: SortKey) => {
        setSort(s => (s?.key === key || (!s && sortKey === key) ? { key, dir: sortDir === 'desc' ? 'asc' : 'desc' } : { key, dir: FIRST_DIR[key] ?? 'desc' }));
        setShown(PAGE);
    };
    const toggleGame = (id: number) => update({ games: filter.games.includes(id) ? filter.games.filter(g => g !== id) : [...filter.games, id] });

    const lineOptions: { value: LineChoice; label: string; ariaLabel?: string }[] = [
        // Only SOG posts different lines per skater; the other categories have fixed thresholds.
        ...(cat.key === 'sog' && view === 'tonight' ? [{ value: 'book', label: 'Book', ariaLabel: "Each skater's posted line" }] : []),
        ...cat.lines.map(l => ({ value: l.key, label: l.label })),
    ];
    const lineValue = lineOptions.some(o => o.value === choice) ? choice : lineOptions[0].value;
    const head = (key: SortKey, label: string, title: string, className?: string, align: 'left' | 'right' | 'center' = 'center') => (
        <SortHeader
            align={align}
            title={title}
            direction={sortKey === key ? sortDir : null}
            onSort={() => onSort(key)}
            className={cn('whitespace-nowrap border-b border-line', className)}
        >
            {label}
        </SortHeader>
    );
    // One game's table is a column narrower, which leaves its L20 and H2H room sooner, and lines up with the card around it.
    const more = one ? 'cq-2xl:table-cell' : 'cq-3xl:table-cell';
    // The headings whose numbers follow "Like tonight" stand on a cyan rule.
    const follows = like ? 'border-brand' : undefined;
    const alike = like ? " like tonight's" : '';
    const showAtt = cat.key === 'sog';
    const colCount = 7 + (view === 'tonight' ? 4 : 0) - (one ? 1 : 0) + (showAtt ? 1 : 0) + (priced ? 3 : 0);
    const toggleOpen = React.useCallback(
        (id: number) =>
            setOpen(prev => {
                const next = new Set(prev);
                if (!next.delete(id)) next.add(id);
                return next;
            }),
        [],
    );

    // Phones: the filter chips scroll with the page; only the stat and line stay pinned.
    const chips = (className: string) => (
        <div role="group" aria-label="Filters" className={cn('-mx-[--gutter] flex items-center gap-2 overflow-x-auto px-[--gutter] pb-0.5 scrollbar-hide cq-lg:mx-0 cq-lg:px-0', one && 'cq-lg:gap-1.5', className)}>
            {one
                ? doc?.games.flatMap(g => [g.away, g.home]).map(tri => (
                      <FilterChip key={tri} selected={filter.team === tri} onSelectedChange={on => update({ team: on ? tri : null })} className="pl-2" leading={<TeamLogo tri={tri} size={24} />}>
                          {tri}
                      </FilterChip>
                  ))
                : null}
            {(['all', 'F', 'D'] as const).map(p => (
                <FilterChip key={p} selected={filter.pos === p} onSelectedChange={() => update({ pos: p })}>
                    {p === 'all' ? 'All' : p}
                </FilterChip>
            ))}
            <FilterChip selected={filter.role === 'top6'} onSelectedChange={v => update({ role: v ? 'top6' : 'all' })} title="Top-six forwards and top-four defence on tonight's lines">
                Top 6
            </FilterChip>
            <FilterChip selected={filter.role === 'pp1'} onSelectedChange={v => update({ role: v ? 'pp1' : 'all' })}>
                PP1
            </FilterChip>
            <FilterChip selected={filter.hot} onSelectedChange={v => update({ hot: v })} title="Last 5 games at least 25 points above his season (or last season) rate">
                Heating up
            </FilterChip>
            {priced ? (
                <FilterChip selected={filter.priced} onSelectedChange={v => update({ priced: v })}>
                    Priced
                </FilterChip>
            ) : null}
            {(catKey === 'pts' || catKey === 'a') && view === 'tonight' ? (
                <FilterChip
                    selected={filter.boost}
                    onSelectedChange={v => update({ boost: v })}
                    count={boostCount}
                    title="Plus money to record a point, skating with a linemate priced -200 or shorter"
                    className={cn(!filter.boost && boostCount > 0 && 'border-warn/50 text-warn')}
                >
                    Elite linemate
                </FilterChip>
            ) : null}
        </div>
    );

    return (
        // Laid out by its own width, on the page and in a card alike; --gutter is what stands between it and their edges.
        <div ref={rootRef} className={cn('flex flex-col gap-4 [container-type:inline-size]', one ? '[--gutter:12px] cq-md:[--gutter:16px]' : '[--gutter:16px] md:[--gutter:24px]')}>
            {one ? null : (
                <>
                    <PageHeading
                        title="Props"
                        actions={
                            hasSlate ? (
                                <Segmented
                                    label="Players shown"
                                    size="sm"
                                    className="ml-auto"
                                    optionClassName="px-2 cq-lg:px-3"
                                    value={view}
                                    onChange={v => {
                                        setView(v);
                                        setSort(null);
                                        setOpen(NONE);
                                        update({ games: [] });
                                    }}
                                    options={[
                                        { value: 'tonight', label: 'Tonight' },
                                        { value: 'league', label: 'League' },
                                    ]}
                                />
                            ) : null
                        }
                    />
                    {view === 'tonight' && games.length ? (
                        <div role="group" aria-label="Games" className="-mx-[--gutter] flex gap-2 overflow-x-auto px-[--gutter] pb-0.5 scrollbar-hide cq-lg:mx-0 cq-lg:flex-wrap cq-lg:px-0">
                            <FilterChip selected={filter.games.length === 0} onSelectedChange={() => update({ games: [] })}>
                                All {games.length}
                            </FilterChip>
                            {games.map(g => (
                                <FilterChip
                                    key={g.id}
                                    selected={filter.games.includes(g.id)}
                                    onSelectedChange={() => toggleGame(g.id)}
                                    aria-label={`${gameLabel(g)}${g.priced ? '' : ', no props posted'}`}
                                    title={gameLabel(g)}
                                    className={cn('gap-2 pl-1.5 pr-3', !g.priced && 'opacity-60')}
                                    leading={
                                        <span className="flex items-center gap-0.5">
                                            <TeamLogo tri={g.away} size={24} />
                                            <TeamLogo tri={g.home} size={24} />
                                        </span>
                                    }
                                >
                                    <LocalTime iso={g.start} className="text-fg-3" />
                                </FilterChip>
                            ))}
                        </div>
                    ) : null}

                    <label htmlFor={searchId} className="sr-only">
                        Search skaters or teams
                    </label>
                    <Input
                        id={searchId}
                        type="search"
                        placeholder="SEARCH"
                        value={filter.q}
                        onChange={e => update({ q: e.target.value })}
                        className="placeholder:tracking-label cq-lg:hidden"
                    />
                </>
            )}

            {/* Sticky: the stat and line always stay named while the table scrolls. */}
            <div
                ref={barRef}
                className={cn(
                    '-mx-[--gutter] flex flex-col gap-2 border-b border-line px-[--gutter] py-2',
                    one ? 'bg-surface-1' : 'bg-bg/95 backdrop-blur',
                    sticky && 'sticky top-[var(--appbar-end)] z-20 [@media(max-height:500px)_and_(max-width:1023px)]:static',
                )}
            >
                <div className="flex flex-wrap items-center gap-2">
                    <Segmented
                        label="Category"
                        value={catKey}
                        onChange={pickCategory}
                        options={CATEGORIES.map(c => ({ value: c.key, label: c.label }))}
                        className="w-full cq-lg:w-auto"
                        optionClassName={cn('flex-1 px-2 cq-lg:min-h-10 cq-lg:flex-none cq-lg:tracking-[0.08em] md:cq-lg:text-base', one ? 'cq-lg:px-3' : 'cq-lg:px-4')}
                    />
                    {/* A stat offers one line or five. This half never wraps and is as high on all of them, so the table keeps its place. */}
                    <div className={cn('flex min-w-0 basis-full items-center gap-2', one ? 'cq-lg:flex-1' : 'cq-3xl:flex-1')}>
                        {lineOptions.length > 1 ? (
                            <Segmented label={`${cat.label} line`} size="sm" value={lineValue} onChange={v => setChoice(v)} options={lineOptions} className="[@container(max-width:21.375rem)]:gap-0" optionClassName={cn('px-1.5 [@container(max-width:21.375rem)]:px-1', one ? 'cq-lg:px-2.5' : 'cq-lg:px-3')} />
                        ) : (
                            <span className="flex min-h-9 items-center px-2 text-micro font-medium uppercase tracking-label text-fg-3 coarse:min-h-[3.25rem]">{cat.lines[0].label}</span>
                        )}
                        {view === 'tonight' ? (
                            <FilterChip
                                selected={liked}
                                onSelectedChange={on => {
                                    setLiked(on);
                                    setLikeDoc(d => d ?? undefined);
                                }}
                                title="Count only games like his game tonight: home or road, time of day, division and rest"
                                className="cq-max-lg:px-1.5"
                            >
                                Like tonight
                            </FilterChip>
                        ) : null}
                        {one ? null : (
                            <>
                                <label htmlFor={`${searchId}-md`} className="sr-only">
                                    Search skaters or teams
                                </label>
                                <Input
                                    id={`${searchId}-md`}
                                    type="search"
                                    placeholder="SEARCH"
                                    value={filter.q}
                                    onChange={e => update({ q: e.target.value })}
                                    className="hidden placeholder:tracking-label cq-lg:ml-auto cq-lg:block cq-lg:min-w-[6.5rem] cq-lg:max-w-56 cq-lg:flex-1"
                                />
                            </>
                        )}
                    </div>
                </div>
                {chips('cq-max-lg:hidden')}
            </div>
            {chips('cq-lg:hidden')}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-micro font-medium uppercase tracking-label text-fg-3">
                <p aria-live="polite">
                    <span className="text-fg-1">{doc ? rows.length : '…'}</span> {rows.length === 1 ? 'skater' : 'skaters'}
                    {view === 'tonight' && slateDate ? <span> · slate {slateDate}</span> : null}
                </p>
                {one && doc?.games[0] ? <Alike game={doc.games[0]} on={!!like} /> : null}
                <p className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-1.5 rounded-[1px] bg-brand" aria-hidden="true" /> over
                    <span className="ml-2 inline-block h-2.5 w-1.5 rounded-[1px] bg-[var(--mute)]" aria-hidden="true" /> under
                    <span className="ml-2 inline-block h-2.5 w-1.5 rounded-[1px] bg-brand opacity-40" aria-hidden="true" />{' '}
                    {/* As wide as the longer of its two names: a wrap here would move the table. */}
                    <span className="after:invisible after:block after:h-0 after:content-['earlier_seasons']">{like ? 'earlier seasons' : seasons.prev}</span>
                </p>
                {likeDoc === null ? <p role="status" className="text-warn">Like tonight unavailable</p> : null}
                {doc?.book_fetched_at && priced ? (
                    <p className="cq-lg:ml-auto">
                        Lines {doc.book_source} · <LocalTime iso={doc.book_fetched_at} />
                    </p>
                ) : null}
            </div>

            {!doc ? (
                failed ? (
                    <p className="panel label p-card">Props unavailable. Try again after the next hourly update.</p>
                ) : (
                    <div aria-busy="true" className="h-[32rem] animate-pulse rounded-card border border-line bg-surface-1/60" />
                )
            ) : one && !allRows.length ? (
                <p className="label">No props for this game yet</p>
            ) : rows.length === 0 ? (
                <div className="panel flex flex-col items-start gap-3 p-card">
                    <p className="label">No skaters match</p>
                    <button
                        type="button"
                        onClick={() => update(DEFAULT_FILTER)}
                        className="min-h-[34px] rounded-full border border-line px-3.5 text-micro font-medium uppercase tracking-chip text-fg-2 hover:border-line-strong hover:text-fg-1"
                    >
                        Clear filters
                    </button>
                </div>
            ) : (
                <ScrollRegion
                    ref={regionRef}
                    stickyStart={narrow}
                    label={`${cat.label} props table`}
                    className={one ? '-mx-[--gutter] border-y border-line cq-lg:overflow-visible' : 'rounded-card border border-line bg-surface-1 cq-4xl:overflow-visible'}
                >
                    <table
                        className={cn(
                            'w-full font-mono text-caption tabular-nums',
                            one ? 'cq-lg:[&_td:last-child:not([colspan])]:pr-[--gutter] cq-lg:[&_tbody_th]:pl-[--gutter] cq-lg:[&_thead_th:first-child]:pl-2 cq-lg:[&_thead_th:last-child]:pr-2' : 'cq-3xl:min-w-[1080px]',
                        )}
                    >
                        <caption className="sr-only">
                            {cat.label} props, {view === 'tonight' ? "tonight's slate" : 'all skaters'}, sorted by {sortKey} {sortDir === 'desc' ? 'highest first' : 'lowest first'}. Hit rates count games over the
                            line{like ? ", only those like tonight's" : ''}; recent windows include {like ? 'earlier seasons' : `${seasons.prev} games early in the season`}.
                        </caption>
                        <thead
                            className={cn(
                                'bg-bg',
                                sticky && (one ? 'cq-lg:sticky cq-lg:top-[calc(var(--appbar-h)+var(--props-bar-h,0px))] cq-lg:z-[15]' : 'cq-4xl:sticky cq-4xl:top-[calc(var(--appbar-h)+var(--props-bar-h,0px))] cq-4xl:z-[15]'),
                            )}
                        >
                            <tr>
                                {head('name', 'Player', 'Skater, tonight’s line and power-play unit', 'sticky left-0 z-10 w-[9.5rem] min-w-[9.5rem] bg-bg cq-lg:w-64', 'left')}
                                {view === 'tonight' && !one ? head('opp', 'Opp', OPP_TITLE[cat.key], 'hidden min-w-[9.75rem] cq-lg:table-cell', 'left') : null}
                                {view === 'tonight' ? head('toi', 'TOI', 'Expected minutes (recent games weighted)', 'hidden cq-3xl:table-cell', 'right') : null}
                                {view === 'tonight' ? head('proj', 'Proj', `pony xG projected ${cat.stat} tonight (the mean behind the fair price)`, 'hidden cq-lg:table-cell', 'right') : null}
                                {showAtt ? head('att', 'Att/G', 'Shot attempts per game, last 10: on net, missed and blocked', 'hidden cq-3xl:table-cell', 'right') : null}
                                <th scope="col" className={cn('whitespace-nowrap border-b border-line px-2 text-left text-micro font-medium uppercase tracking-[0.06em] text-fg-3 cq-max-xl:px-1', follows)}>
                                    <span className="hidden cq-lg:inline">Last 20{like ? <span className="text-brand"> like tonight</span> : null}</span>
                                    <span className="cq-lg:hidden">Games</span>
                                </th>
                                {head('l5', 'L5', `Over in the last 5 games${alike}`, cn('hidden cq-lg:table-cell', follows))}
                                {head('l10', 'L10', `Over in the last 10 games${alike}`, follows)}
                                {head('l20', 'L20', `Over in the last 20 games${alike}`, cn('hidden', more, follows))}
                                {head('szn', seasons.cur, like ? `Over in this season's games${alike}` : 'Over this season (last season lives in the row detail)', cn('hidden cq-lg:table-cell', follows))}
                                {view === 'tonight' ? head('h2h', 'H2H', `Over in his latest games against tonight's opponent${like ? ', only those like tonight' : ''} (up to 10, since 2022-23)`, cn('hidden', more, follows)) : null}
                                {head('streak', 'Strk', `Games in a row${alike} over the line`, cn('hidden cq-4xl:table-cell', follows))}
                                {priced ? head('imp', 'Book', 'Posted over price; implied chance (two-way lines de-vigged, one-way prices include the vig)', 'hidden cq-3xl:table-cell', 'right') : null}
                                {priced ? head('fair', 'Fair', 'pony xG fair price for the over, and its chance', 'hidden cq-3xl:table-cell', 'right') : null}
                                {priced ? head('edge', 'Edge', 'pony xG minus book implied, in percentage points', 'cq-lg:min-w-[5rem]', 'right') : null}
                            </tr>
                        </thead>
                        <tbody aria-busy={waiting} className={cn('transition-opacity duration-150 motion-reduce:transition-none', waiting && 'opacity-50')}>
                            {visible.map(r => (
                                <PropRow
                                    key={r.p.id}
                                    r={r}
                                    cat={cat}
                                    choice={choice}
                                    view={view}
                                    one={one}
                                    priced={priced}
                                    open={open.has(r.p.id)}
                                    showAtt={showAtt}
                                    shared={open.has(r.p.id) ? detail : undefined}
                                    onToggle={toggleOpen}
                                    doc={doc}
                                    colCount={colCount}
                                    more={more}
                                />
                            ))}
                        </tbody>
                    </table>
                </ScrollRegion>
            )}

            {doc && rows.length > shown ? (
                <button
                    type="button"
                    onClick={() => setShown(n => n + PAGE)}
                    className="mx-auto min-h-[34px] rounded-full border border-line px-4 text-micro font-medium uppercase tracking-chip text-fg-2 transition-colors hover:border-line-strong hover:text-fg-1 coarse:min-h-11"
                >
                    Show {Math.min(PAGE, rows.length - shown)} more · {rows.length - shown} left
                </button>
            ) : null}
        </div>
    );
}

interface PropRowProps {
    r: Row;
    cat: Category;
    choice: LineChoice;
    view: View;
    /** One game's board: its opponent column is gone and the rank stands under the name. */
    one: boolean;
    priced: boolean;
    open: boolean;
    showAtt: boolean;
    /** The detail file, for the opened row only. */
    shared: PropsDetailDoc | null | undefined;
    onToggle: (id: number) => void;
    doc: PropsDoc;
    colCount: number;
    /** From what width the L20 and H2H columns are in. */
    more: string;
}

const PropRow = React.memo(function PropRow({ r, cat, choice, view, one, priced, open, showAtt, shared, onToggle, doc, colCount, more }: PropRowProps) {
    const { p, line } = r;
    const book = p.book?.[line.key];
    const alike = r.cuts ? ' like tonight' : '';
    const detailId = `prop-detail-${p.id}`;
    return (
        <>
            {/* Touch: the whole row opens the detail (the name button stays the keyboard and screen-reader control). */}
            <tr
                className="group coarse:cursor-pointer"
                onClick={e => {
                    if (!(e.target as Element).closest('button, a') && window.matchMedia('(pointer: coarse)').matches) onToggle(p.id);
                }}
            >
                <th scope="row" className={cn(CELL_BG, 'sticky left-0 z-10 h-11 w-[9.5rem] min-w-[9.5rem] border-b border-line px-2 text-left font-normal cq-max-xl:px-1.5 cq-lg:w-64')}>
                    <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={detailId}
                        onClick={() => onToggle(p.id)}
                        className="flex w-full items-center gap-2 text-left focus-visible:outline-offset-[-2px] cq-max-lg:max-w-[10rem] cq-max-xl:max-w-[9.5rem]"
                    >
                        <TeamLogo tri={p.team} size={22} />
                        <span className="flex min-w-0 flex-col">
                            <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-bold text-fg-1 group-hover:text-brand">
                                    <span className="cq-lg:hidden">{shortName(p.name)}</span>
                                    <span className="hidden cq-lg:inline">{p.name}</span>
                                </span>
                                <span className="shrink-0 text-micro uppercase text-fg-3">{p.pos}</span>
                                {r.hot ? (
                                    <span className="shrink-0 rounded-chip bg-warn/10 px-1 text-micro font-semibold uppercase leading-4 text-warn" title="Last 5 well above his baseline">
                                        Hot
                                    </span>
                                ) : null}
                            </span>
                            <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-micro text-fg-3 cq-max-lg:gap-1">
                                <UnitChip unit={p.unit} pp={p.pp} move={p.move} />
                                {view === 'tonight' && p.opp && !one ? (
                                    <span className="uppercase cq-lg:hidden">
                                        {p.home ? 'vs' : '@'} {p.opp}
                                    </span>
                                ) : null}
                                {view === 'tonight' && cat.key === 'sog' && choice === 'book' ? <span className="uppercase text-fg-2">{line.label}</span> : null}
                                {one && r.opp ? <AgainstRank a={r.opp} /> : null}
                                {r.boost ? (
                                    <span className="truncate text-warn" title={`Skates with ${r.boost.mate.name}, ${Math.round(r.boost.imp * 100)}% to record a point`}>
                                        w/ {r.boost.mate.name.split(' ').slice(-1)[0]}
                                    </span>
                                ) : null}
                            </span>
                        </span>
                    </button>
                </th>
                {view === 'tonight' && !one ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 cq-lg:table-cell')}>
                        {p.opp ? (
                            <span className="flex items-center gap-1.5">
                                <span className="text-fg-3">{p.home ? 'vs' : '@'}</span>
                                <TeamLogo tri={p.opp} size={18} />
                                <span className="text-fg-2">{p.opp}</span>
                                {r.opp ? <AgainstRank a={r.opp} /> : null}
                            </span>
                        ) : null}
                        {r.cuts ? (
                            <span className="block text-micro leading-4 text-fg-3" title="What makes a game like tonight's for him">
                                {r.cuts.map((c, i) => (
                                    <React.Fragment key={c}>
                                        {i ? ' · ' : null}
                                        <span className={cn(c === 'b2b' && 'text-warn')}>{cutLabel(c, p, seasons)}</span>
                                    </React.Fragment>
                                ))}
                            </span>
                        ) : null}
                    </td>
                ) : null}
                {view === 'tonight' ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 text-right text-fg-2 cq-3xl:table-cell')}>{p.toi?.toFixed(1) ?? '—'}</td>
                ) : null}
                {view === 'tonight' ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 text-right cq-lg:table-cell')}>
                        {r.proj != null ? (
                            <span className="flex flex-col items-end leading-tight">
                                <span className="text-model">{r.proj.toFixed(cat.key === 'sog' ? 1 : 2)}</span>
                                {cat.key === 'sog' ? (
                                    <span className="text-micro text-fg-3" title={`Projection minus the ${line.label} line`}>
                                        {r.proj - (line.k - 0.5) >= 0 ? '+' : '−'}
                                        {Math.abs(r.proj - (line.k - 0.5)).toFixed(1)}
                                    </span>
                                ) : null}
                            </span>
                        ) : (
                            <span className="text-fg-disabled">—</span>
                        )}
                    </td>
                ) : null}
                {showAtt ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 text-right cq-3xl:table-cell', r.att == null ? 'text-fg-disabled' : 'text-fg-1')}>
                        {r.att?.toFixed(1) ?? '—'}
                    </td>
                ) : null}
                <td className={cn(CELL_BG, 'h-11 border-b border-line px-1 cq-lg:px-2')}>
                    <HitTape log={r.seen.log} cat={cat} line={line} className="hidden cq-lg:block" />
                    <HitTape log={r.seen.log} cat={cat} line={line} games={10} size="compact" className="cq-lg:hidden" />
                </td>
                <RateCell cat={cat} r={r.l5} title={`Last 5${alike}`} className="hidden cq-lg:table-cell" />
                <RateCell cat={cat} r={r.l10} title={`Last 10${alike}`} />
                <RateCell cat={cat} r={r.l20} title={`Last 20${alike}`} className={cn('hidden', more)} />
                <RateCell cat={cat} r={r.szn} title={`${seasons.cur}${alike}`} className="hidden cq-lg:table-cell" />
                {view === 'tonight' ? <RateCell cat={cat} r={r.h2h} title={`${p.opp ? `vs ${p.opp}` : 'H2H'}${alike}`} className={cn('hidden', more)} /> : null}
                <td className={cn(CELL_BG, 'hidden h-11 border-b border-line px-2 text-center text-fg-2 cq-4xl:table-cell')}>{r.streak || <span className="text-fg-disabled">0</span>}</td>
                {priced ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 text-right cq-3xl:table-cell')}>
                        {book ? (
                            <span className="flex flex-col items-end leading-tight">
                                <span className="text-fg-1">{american(book.over)}</span>
                                <span className="text-micro text-fg-3">
                                    {book.imp != null ? `${Math.round(book.imp * 100)}%` : ''}
                                    {book.devig ? '' : '*'}
                                </span>
                            </span>
                        ) : (
                            <span className="text-fg-disabled">—</span>
                        )}
                    </td>
                ) : null}
                {priced ? (
                    <td className={cn(CELL_BG, 'hidden h-11 whitespace-nowrap border-b border-line px-2 text-right cq-3xl:table-cell')}>
                        {r.fair != null ? (
                            <span className="flex flex-col items-end leading-tight">
                                <span className="text-model">{fairAmerican(r.fair)}</span>
                                <span className="text-micro text-fg-3">{Math.round(r.fair * 100)}%</span>
                            </span>
                        ) : (
                            <span className="text-fg-disabled">—</span>
                        )}
                    </td>
                ) : null}
                {priced ? (
                    <td className={cn(CELL_BG, 'h-11 border-b border-line pl-1 pr-2 text-right cq-lg:px-2')}>
                        <span className="flex items-center justify-end gap-2">
                            <span className="flex flex-col items-end leading-tight">
                                <EdgeValue e={r.edge} className="min-w-[2.75rem] cq-max-xl:min-w-[2.5rem] cq-lg:min-w-[3.25rem] cq-lg:px-1.5" />
                                {r.fair != null ? (
                                    <span className="flex flex-col items-end whitespace-nowrap pr-1 text-micro leading-[14px] cq-3xl:hidden">
                                        <span className="text-model">{fairAmerican(r.fair)}</span>
                                        {book ? <span className="text-fg-2">{american(book.over)}</span> : null}
                                    </span>
                                ) : null}
                            </span>
                        </span>
                    </td>
                ) : null}
            </tr>
            {open ? (
                <tr id={detailId}>
                    <td colSpan={colCount} className="border-b border-line bg-surface-2 p-0">
                        {/* Below xl the detail stays on screen while a wide table scrolls sideways, clear of the fade at its edge. */}
                        <div className={cn('cq-max-4xl:sticky cq-max-4xl:left-0 cq-max-4xl:w-[var(--props-view-w,100%)]', !one && 'cq-3xl:cq-max-4xl:pr-8')}>
                            <PropDetail r={r} cat={cat} doc={doc} shared={shared} seasons={seasons} />
                        </div>
                    </td>
                </tr>
            ) : null}
        </>
    );
});
