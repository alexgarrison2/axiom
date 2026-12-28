'use client';

import * as React from 'react';
import Link from 'next/link';
import { Segmented } from '@/components/ui/segmented';
import { FilterChip } from '@/components/ui/filter-chip';
import { DIVISIONS } from '@/lib/pony/teams';
import { Slider } from '@/components/ui/slider';
import { dateFormatter, formatTime } from '@/lib/format/time';
import { TEAM_CODES } from '@/components/ui/team-color';
import { Crest } from '@/components/ui/crest';
import { shortDate, signed } from '@/components/views/format';
import { cn } from '@/lib/utils';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { GlossLink } from '@/components/ui/gloss-link';
import { isCorrect, isNoLean, isWrong, pickOf, pickProb, pickUnits, type ExcludedGame, type GradedGame } from './types';
import { fmtUnits } from './ledger-data';
import type { GameTypeKey } from './report';
import { groupByDay, summarize, vsMarket, type DayGroup, type DayShape, type SpanSummary } from './summary';
import { DAYS, inRange, isFiltered, matches, NO_FILTER, ofType, playedIndex, teamSubject, type DateRange, type PickFilter } from './filters';
import type { GradedGamesState } from './useGradedGames';
import { Breakdown, BreakdownSkeleton } from './BreakdownTable';
import { breakdown, type BreakdownView } from './breakdown';
import { fmtInt } from '@/components/views/format';

/** Days listed before More (about a month of slates). */
const PAGE = 30;

const MORE_BTN =
    'self-center rounded-control border border-line-strong px-4 py-1.5 text-micro font-medium uppercase tracking-[0.14em] text-fg-1 transition-colors hover:border-brand hover:text-brand coarse:min-h-11';
const ROW_LI = 'border-t border-line/60 bg-surface-1 first:border-t-0';
const DAY_LI = 'border-t border-line first:border-t-0';
/** Fixed day-row height, shared with the loading placeholder so nothing shifts. */
const DAY_H = 'min-h-14';
const STRIP = 'rounded-card border border-dashed border-line-strong px-3 py-2';
const LIST_UL = 'panel flex flex-col overflow-hidden';
/** One grid for the header and every row so the columns line up: result, date, final, predicted, pick, how sure, units, chevron. */
const COLS =
    // Tablet (md to lg) gives the final more room so the team, score and OT/PO tags never run into the projected score.
    // Pick is a fixed 7rem (the day row's vs-mkt fits) so the confidence bar sits right after the picked team.
    'md:max-lg:grid-cols-[2rem_3.5rem_minmax(0,2fr)_minmax(0,0.9fr)_7rem_minmax(0,0.9fr)_4.5rem_1.25rem] lg:grid-cols-[2rem_4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_7rem_minmax(0,1fr)_4.5rem_1.25rem]';
const SELECT = 'h-8 rounded-control border border-line-strong bg-surface-1 px-2 text-base uppercase tracking-[0.08em] text-fg-1 md:text-caption coarse:h-11';

type ResultFilter = 'all' | 'hit' | 'miss';
const RESULT_OPTIONS: { value: ResultFilter; label: string; ariaLabel?: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'hit', label: '✓', ariaLabel: 'Right' },
    { value: 'miss', label: '✕', ariaLabel: 'Wrong' },
];

/** Touch: 44px result segments, drawn a little tighter so the first toolbar row still fits a 320px phone. */
const RESULT_SEG = 'coarse:gap-0.5';
const RESULT_OPT = 'coarse:min-w-11 coarse:px-2';

export function GameList({
    data,
    filter,
    onFilter,
    range,
    onRange,
    heading,
    season,
    type,
    currentSeason,
    expected = 0,
    shape,
    expectedNoLean = 0,
    excluded = [],
}: {
    /** The page's graded games (useGradedGames). */
    data: GradedGamesState;
    /** The page's game filter and date window: every section follows them, so the page owns them. */
    filter: PickFilter;
    onFilter: (f: PickFilter) => void;
    range: DateRange;
    onRange: (r: DateRange) => void;
    /** The section heading, drawn under the filter bar (the bar filters the whole page, not just this list). */
    heading?: React.ReactNode;
    season: string;
    type: GameTypeKey;
    currentSeason?: string;
    /** Live graded picks the report counts for this view; sizes the loading placeholder so nothing shifts. */
    expected?: number;
    /** Days with a pick for this view (live picks); sizes the placeholder exactly. */
    shape?: DayShape;
    /** Coin flips (no lean) the report counts for this view; reserves the no-lean strip while loading. */
    expectedNoLean?: number;
    /** Finals deliberately left out of grading, with a reason. */
    excluded?: ExcludedGame[];
}) {
    const [result, setResult] = React.useState<ResultFilter>('all');
    const [includeRetro, setIncludeRetro] = React.useState(false);
    const [shown, setShown] = React.useState(PAGE);
    const [open, setOpen] = React.useState<number | null>(null);
    /** Expanded days. Every day starts collapsed and only the reader opens one. */
    const [openDays, setOpenDays] = React.useState<ReadonlySet<string>>(() => new Set());
    /** The breakdown table's grouping: kept here so it survives a season switch. */
    const [view, setView] = React.useState<BreakdownView>('team');
    const teamId = React.useId();
    const dayId = React.useId();
    /** Phones leave out the day rows' dots, goals error and confidence, which have no room there (a fifth of the page's elements). */
    const phone = useMediaQuery(PHONE_QUERY);
    /** A filter changed: back to the first page with every day collapsed. */
    const refilter = () => {
        setShown(PAGE);
        setOpenDays(new Set());
    };

    // Back to the first page, all collapsed, when the selection changes.
    React.useEffect(() => {
        setShown(PAGE);
        setOpen(null);
        setOpenDays(new Set());
    }, [season, type, includeRetro]);

    const { loading } = data;
    const base = React.useMemo(() => data.rows.filter(g => ofType(g, type) && (includeRetro || !g.retro)), [data.rows, type, includeRetro]);
    const dates = React.useMemo(() => [...new Set(base.map(g => g.date))].sort(), [base]);
    // The slider's thumbs: the first and last game dates inside the page's date window.
    const win = React.useMemo<[number, number]>(() => {
        const last = Math.max(0, dates.length - 1);
        if (!range) return [0, last];
        const lo = dates.findIndex(d => d >= range[0]);
        const hi = dates.findLastIndex(d => d <= range[1]);
        const a = lo < 0 ? last : lo;
        return [a, Math.max(a, hi)];
    }, [range, dates]);
    // Back-to-backs are read off every loaded game (back-filled included), not just the ones shown.
    const played = React.useMemo(() => playedIndex(data.rows), [data.rows]);
    const retroCount = React.useMemo(() => data.rows.filter(g => g.retro && ofType(g, type)).length, [data.rows, type]);

    const inWindow = React.useMemo(() => base.filter(g => inRange(g, range) && matches(g, filter, played)), [base, range, filter, played]);
    // The pick list and its record leave out coin flips (isCoinFlip, the slate's rule); they get their own strip.
    const rows = React.useMemo(
        () => inWindow.filter(g => !isNoLean(g) && (result === 'all' || (result === 'hit' ? isCorrect(g) : isWrong(g)))),
        [inWindow, result],
    );
    const noLean = React.useMemo(() => (result === 'all' ? inWindow.filter(isNoLean) : []), [inWindow, result]);
    // Days summarise exactly the filtered games: with All, a day's coin flips count toward its log loss as in the KPIs.
    const days = React.useMemo(() => groupByDay(result === 'all' ? inWindow : rows), [inWindow, rows, result]);
    const pageDays = days.slice(0, shown);
    // The breakdown regroups exactly the games the days summarise.
    const groups = React.useMemo(() => breakdown(result === 'all' ? inWindow : rows, view, played), [inWindow, rows, result, view, played]);
    const allOpen = pageDays.every(d => openDays.has(d.date));
    const refine = (patch: Partial<PickFilter>) => {
        onFilter({ ...filter, ...patch });
        refilter();
    };
    /** The situations are about the chosen team, else about the model's pick. */
    const subject = teamSubject(filter) ? filter.who : null;
    const toggleDay = (date: string) => {
        const next = new Set(openDays);
        if (next.has(date)) next.delete(date);
        else next.add(date);
        setOpenDays(next);
    };

    // KPIs cover the whole filtered span (team, dates, back-filled), not just the right/wrong rows on show.
    const summary = React.useMemo(() => summarize(inWindow), [inWindow]);
    const legacyShown = !!currentSeason && rows.some(g => g.legacy && g.season >= currentSeason);
    // Every row legacy: one LEGACY tag by the record instead of one per row.
    const allLegacy = legacyShown && rows.every(g => g.legacy);

    /** Phones: no back-filled switch and no LEGACY tag, so expand-all shares the date row. */
    const lone = !retroCount && !legacyShown;
    const excludedShown = type === 'playoffs' ? [] : excluded;
    const excludedNote = excludedShown.length ? <ExcludedList games={excludedShown} /> : null;
    /** Under the filter bar the heading keeps a little air, so the bar reads as the page's, not the section's. */
    const headingUnderBar = heading ? <div className="mt-2">{heading}</div> : null;
    if (loading) {
        // Without a known shape, assume ~7 picks a day.
        const expectedDays = shape?.days ?? Math.ceil(expected / 7);
        return (
            <ListSkeleton
                heading={expectedDays ? headingUnderBar : heading}
                days={Math.min(PAGE, expectedDays)}
                more={expectedDays > PAGE}
                after={
                    <>
                        {expectedNoLean ? <StripPlaceholder /> : null}
                        {excludedNote}
                        {/* Another season loading: the table on screen (still the last season's rows) sizes its own placeholder. */}
                        {expectedDays ? <BreakdownSkeleton rows={data.rows.length ? (rows.length ? groups.length : 0) : (shape?.teams ?? 0)} /> : null}
                    </>
                }
            />
        );
    }
    if (data.failed) {
        return (
            <div className="flex flex-col gap-2">
                {heading}
                <div role="alert" className="panel flex items-center gap-3 border-dashed px-3 py-2">
                    <p className="label text-warn">Unavailable</p>
                    <button type="button" onClick={data.retry} className={cn(MORE_BTN, 'ml-auto')}>
                        Retry
                    </button>
                </div>
                {excludedNote}
            </div>
        );
    }
    if (!base.length && !retroCount) {
        return (
            <div className="flex flex-col gap-2">
                {heading}
                <p className="label">0 graded</p>
                {excludedNote}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2">
            {/* Phones: team and result share the first row, the date window gets its own, and the back-filled switch,
                LEGACY and expand-all share the last (the shown count is the KPI record, so it is read out, not drawn).
                With neither switch nor tag, expand-all joins the date row instead of sitting alone. */}
            <div className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 max-sm:gap-x-2 max-[359.98px]:px-2">
                <label htmlFor={teamId} className="sr-only">
                    Team
                </label>
                <select
                    id={teamId}
                    value={filter.who}
                    onChange={e => refine({ who: e.target.value })}
                    className={cn(SELECT, 'max-sm:flex-1 max-sm:tracking-[0.04em] max-[359.98px]:tracking-normal', filter.who !== 'all' && 'border-brand/60 text-brand')}
                >
                    <option value="all">All teams</option>
                    <optgroup label="Divisions">
                        {Object.keys(DIVISIONS).map(d => (
                            <option key={d} value={`div:${d}`}>
                                {d}
                            </option>
                        ))}
                        <option value="div:same">In-division games</option>
                    </optgroup>
                    <optgroup label="Teams">
                        {TEAM_CODES.map(t => (
                            <option key={t} value={t}>
                                {t}
                            </option>
                        ))}
                    </optgroup>
                </select>
                <Segmented
                    label="Result"
                    size="sm"
                    value={result}
                    onChange={v => {
                        setResult(v);
                        refilter();
                    }}
                    options={RESULT_OPTIONS}
                    className={RESULT_SEG}
                    optionClassName={RESULT_OPT}
                />
                {retroCount ? (
                    <button
                        type="button"
                        role="switch"
                        aria-checked={includeRetro}
                        onClick={() => setIncludeRetro(v => !v)}
                        className="inline-flex min-h-8 items-center gap-2 rounded-control text-micro font-medium uppercase tracking-[0.12em] text-fg-2 max-sm:order-2 coarse:min-h-11"
                    >
                        <span className={cn('relative inline-block h-4 w-7 rounded-full border transition-colors', includeRetro ? 'border-brand bg-brand/30' : 'border-line-strong bg-surface-2')}>
                            <span className={cn('absolute top-[1px] h-3 w-3 rounded-full transition-transform', includeRetro ? 'translate-x-[13px] bg-brand' : 'translate-x-[1px] bg-fg-2')} />
                        </span>
                        <span>
                            <span className="max-[359.98px]:hidden">Back-filled</span>
                            <abbr title="Back-filled" className="hidden no-underline max-[359.98px]:inline">
                                BF
                            </abbr>{' '}
                            {retroCount.toLocaleString('en-US')}
                        </span>
                    </button>
                ) : null}
                {dates.length > 2 ? (
                    <div className={cn('flex min-w-[14rem] flex-1 items-center gap-3 max-sm:order-1', lone ? 'max-sm:min-w-0' : 'max-sm:basis-full')}>
                        <span className="sr-only" id="date-window">
                            Dates
                        </span>
                        <Slider
                            aria-labelledby="date-window"
                            min={0}
                            max={dates.length - 1}
                            step={1}
                            value={win}
                            minStepsBetweenThumbs={0}
                            onValueChange={v => {
                                // Both thumbs at the ends is no window at all: new game days then fall inside it.
                                onRange(v[0] <= 0 && v[1] >= dates.length - 1 ? null : [dates[v[0]], dates[v[1]]]);
                                refilter();
                            }}
                            className="flex-1"
                        />
                        <span className="shrink-0 text-micro text-fg-2">
                            {shortDate(dates[win[0]])}–{shortDate(dates[win[1]])}
                        </span>
                    </div>
                ) : null}
                {legacyShown ? (
                    <GlossLink term="legacy" desc="Published by the previous site model" className="ml-auto max-sm:order-2 max-sm:ml-0">
                        <span className="rounded-chip border border-line-strong px-1 text-micro text-fg-2">LEGACY</span>
                    </GlossLink>
                ) : null}
                <div className={cn('flex items-center gap-3 max-sm:ml-auto', lone ? 'max-sm:order-1' : 'max-sm:order-2', !legacyShown && 'ml-auto')}>
                    <p className="text-micro uppercase tracking-label text-fg-3 max-sm:sr-only" aria-live="polite">
                        {rows.length.toLocaleString('en-US')} shown
                        {includeRetro ? <span className="ml-2 text-warn">+BF</span> : null}
                    </p>
                    {pageDays.length > 1 ? (
                        <button
                            type="button"
                            aria-label={allOpen ? 'Collapse all days' : 'Expand all days'}
                            title={allOpen ? 'Collapse all' : 'Expand all'}
                            onClick={() => setOpenDays(allOpen ? new Set() : new Set(pageDays.map(d => d.date)))}
                            className="-my-1 inline-flex h-8 w-8 items-center justify-center rounded-control border border-line-strong text-fg-2 transition-colors hover:border-brand hover:text-brand coarse:h-11 coarse:w-11"
                        >
                            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4">
                                <path
                                    d={allOpen ? 'M4 7l4-4 4 4M4 13l4-4 4 4' : 'M4 3l4 4 4-4M4 9l4 4 4-4'}
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                    ) : null}
                </div>
                {/* Situations: the chosen team's when one team is chosen, else the model's pick's. Scrolls sideways on phones. */}
                <div
                    role="group"
                    aria-label="Situations"
                    className="flex basis-full items-center gap-2 overflow-x-auto border-t border-line pt-2 scrollbar-hide max-sm:order-3 sm:-mx-3 sm:px-3"
                >
                    <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-micro font-medium uppercase tracking-label text-fg-3">
                        {subject ? (
                            <>
                                <Crest tri={subject} size={20} className="drop-shadow-none" />
                                {subject}
                            </>
                        ) : (
                            'Pick'
                        )}
                    </span>
                    {(['home', 'road'] as const).map(v => (
                        <FilterChip
                            key={v}
                            selected={filter.venue === v}
                            onSelectedChange={on => refine({ venue: on ? v : null })}
                            title={subject ? `${subject} ${v === 'home' ? 'at home' : 'on the road'}` : `Picked the ${v === 'home' ? 'home' : 'road'} team`}
                            className="shrink-0"
                        >
                            {v === 'home' ? 'Home' : 'Road'}
                        </FilterChip>
                    ))}
                    {(['fav', 'dog'] as const).map(v => (
                        <FilterChip
                            key={v}
                            selected={filter.role === v}
                            onSelectedChange={on => refine({ role: on ? v : null })}
                            title={`${subject ? `${subject} as` : 'Picked'} the market ${v === 'fav' ? 'favourite' : 'underdog'}`}
                            className="shrink-0"
                        >
                            {v === 'fav' ? 'Fav' : 'Dog'}
                        </FilterChip>
                    ))}
                    <FilterChip
                        selected={filter.b2b}
                        onSelectedChange={on => refine({ b2b: on })}
                        title={subject ? `${subject} played the day before` : 'The picked team played the day before'}
                        className="shrink-0"
                    >
                        B2B
                    </FilterChip>
                    <label htmlFor={dayId} className="sr-only">
                        Day of the week
                    </label>
                    <select
                        id={dayId}
                        value={filter.day ?? ''}
                        onChange={e => refine({ day: e.target.value === '' ? null : Number(e.target.value) })}
                        className={cn(SELECT, 'shrink-0 rounded-full px-3', filter.day != null && 'border-brand/60 text-brand')}
                    >
                        <option value="">Any day</option>
                        {[1, 2, 3, 4, 5, 6, 0].map(d => (
                            <option key={d} value={d}>
                                {DAYS[d]}
                            </option>
                        ))}
                    </select>
                    {isFiltered(filter) ? (
                        <button
                            type="button"
                            onClick={() => refine(NO_FILTER)}
                            className="ml-auto inline-flex min-h-8 shrink-0 items-center rounded-control px-2 text-micro font-medium uppercase tracking-[0.12em] text-fg-2 transition-colors hover:text-brand coarse:min-h-11"
                        >
                            Clear
                        </button>
                    ) : null}
                </div>
            </div>

            {headingUnderBar}
            <KpiStrip s={summary} />

            {rows.length === 0 ? (
                <p className="label py-2">No matches</p>
            ) : (
                <ul className={LIST_UL}>
                    <li aria-hidden="true" className={cn('hidden items-end gap-x-3 border-b border-line bg-surface-2/60 px-4 py-2 text-micro uppercase tracking-label text-fg-3 md:grid', COLS)}>
                        <span />
                        <span>Date</span>
                        <span>Final</span>
                        <span className="text-center">Predicted</span>
                        <span>Pick</span>
                        <span>Confidence</span>
                        <span className="text-right">Units</span>
                        <span />
                    </li>
                    {pageDays.map(d => (
                        <DayItem key={d.date} day={d} phone={phone} open={openDays.has(d.date)} onToggle={() => toggleDay(d.date)}>
                            {d.picks.map(g => (
                                <GameRowItem
                                    key={g.id}
                                    game={g}
                                    showLegacy={!allLegacy && !!currentSeason && g.season >= currentSeason}
                                    open={open === g.id}
                                    onToggle={() => setOpen(o => (o === g.id ? null : g.id))}
                                />
                            ))}
                        </DayItem>
                    ))}
                </ul>
            )}
            {days.length > shown ? (
                <button type="button" onClick={() => setShown(s => s + PAGE)} className={MORE_BTN}>
                    More · {(days.length - shown).toLocaleString('en-US')} days
                </button>
            ) : null}
            {noLean.length ? <NoLeanList games={noLean} /> : null}
            {excludedNote}
            {rows.length ? <Breakdown rows={groups} view={view} onView={setView} /> : null}
        </div>
    );
}

/** KPI callouts for the filtered span. */
function KpiStrip({ s }: { s: SpanSummary }) {
    const pct = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
    const vsMkt = s.marketN >= 5 && s.modelLogLossSame != null && s.marketLogLoss != null ? s.modelLogLossSame - s.marketLogLoss : null;
    const roi = s.units != null && s.risked ? s.units / s.risked : 0;
    return (
        <div role="group" aria-label="Summary of the games shown" className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            <Kpi label="Picks right" value={pct(s.accuracy)} sub={`${fmtInt(s.hits)}-${fmtInt(s.picks - s.hits)} · ${fmtInt(s.n)} graded`} />
            <Kpi
                label="Units"
                value={s.units == null ? '—' : fmtUnits(s.units)}
                sub={s.units == null ? 'no priced picks' : `ROI ${roi >= 0 ? '+' : '−'}${Math.abs(roi * 100).toFixed(1)}% · ${s.risked.toFixed(1)}u risked`}
                tone={s.units == null ? undefined : s.units >= 0 ? 'pos' : 'neg'}
            />
            <Kpi label="Avg confidence" value={s.avgConfidence == null ? '—' : `${s.avgConfidence.toFixed(1)}%`} sub={s.accuracy != null && s.avgConfidence != null ? `hit rate ${(s.accuracy * 100 - s.avgConfidence >= 0 ? '+' : '−')}${Math.abs(s.accuracy * 100 - s.avgConfidence).toFixed(1)} pts vs confidence` : undefined} />
            <Kpi
                label="Log loss"
                term="log-loss"
                value={s.logLoss == null ? '—' : s.logLoss.toFixed(3)}
                sub={vsMkt == null ? 'coin 0.693' : `${vsMkt <= 0 ? '▼' : '▲'} ${Math.abs(vsMkt).toFixed(3)} vs market`}
                tone={vsMkt == null ? undefined : vsMkt <= 0 ? 'pos' : 'neg'}
            />
            <Kpi
                label="Goals error"
                value={s.totalGoalsMae == null ? '—' : s.totalGoalsMae.toFixed(2)}
                sub={s.scoreN ? `avg miss on total goals · ${fmtInt(s.scoreN)} games` : 'no projected scores'}
                className="max-lg:col-span-2"
            />
        </div>
    );
}

function Kpi({ label, term, value, sub, tone, className }: { label: string; term?: string; value: string; sub?: string; tone?: 'pos' | 'neg'; className?: string }) {
    return (
        <div className={cn('panel flex min-w-0 flex-col gap-1.5 px-3 py-2.5 md:px-4 md:py-3', className)}>
            {term ? (
                <GlossLink term={term} className="label self-start">
                    {label}
                </GlossLink>
            ) : (
                <span className="label">{label}</span>
            )}
            <span className="font-display text-[32px] font-bold leading-none text-fg-1 md:text-[40px]">{value}</span>
            {sub ? <span className={cn('text-micro uppercase tracking-wide', tone === 'pos' ? 'text-pos' : tone === 'neg' ? 'text-neg' : 'text-fg-3')}>{sub}</span> : null}
        </div>
    );
}

/** How sure the model was of its pick: a bar from a coin flip (50) to a strong lean (80+), toned by whether it was right. */
function ConfBar({ prob, ok, bar = 'max-w-24' }: { prob: number; ok: boolean; bar?: string }) {
    const w = Math.max(0, Math.min(100, ((prob - 50) / 30) * 100));
    return (
        <span className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className={cn('relative h-1.5 w-full rounded-full bg-line', bar)}>
                <span className={cn('absolute inset-y-0 left-0 rounded-full', ok ? 'bg-pos/80' : 'bg-neg/80')} style={{ width: `${Math.max(w, 4)}%` }} />
            </span>
            <span className={cn('w-10 shrink-0 text-right text-body font-bold tabular-nums', ok ? 'text-fg-1' : 'text-fg-2')}>{prob.toFixed(0)}%</span>
        </span>
    );
}

/** Units won or lost betting to win 1u (see pickUnits), toned by sign. */
function UnitsCell({ units, bold }: { units: number | null; bold?: boolean }) {
    if (units == null) return <span className="text-body text-fg-3">—</span>;
    const shown = fmtUnits(units);
    const tone = shown.startsWith('±') ? 'text-fg-2' : units > 0 ? 'text-pos' : 'text-neg';
    return (
        <span className={cn('whitespace-nowrap text-body tabular-nums', bold && 'font-bold', tone)}>
            <span className="sr-only">units </span>
            {shown}
        </span>
    );
}

/** "Thu · Oct 2" for a YYYY-MM-DD game date. */
function dayLabel(iso: string): string {
    const d = new Date(`${iso}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return `${dateFormatter('en-US', { weekday: 'short', timeZone: 'UTC' }).format(d)} · ${shortDate(iso)}`;
}

const MICRO = 'text-micro uppercase tracking-label text-fg-3';

/**
 * One day of picks: a summary row on the game grid (record and hit rate under Final, goals error under
 * Predicted, log loss vs the market under Pick, average confidence under Confidence, units under Units)
 * that expands to the day's game rows. Phones keep the date, record and units. Collapsed days keep their rows out of the DOM.
 */
function DayItem({ day, phone, open, onToggle, children }: { day: DayGroup; phone: boolean; open: boolean; onToggle: () => void; children: React.ReactNode }) {
    const s = day.summary;
    const listId = `day-${day.date}`;
    const misses = s.picks - s.hits;
    const hitPct = s.accuracy == null ? '—' : `${Math.round(s.accuracy * 100)}%`;
    const d = vsMarket(s);
    const shownD = d == null ? null : signed(d, 3);
    const tone = d == null || shownD?.startsWith('±') ? 'text-fg-2' : d < 0 ? 'text-pos' : 'text-neg';
    const ll = (
        <span className="flex flex-col items-end leading-none md:flex-row md:items-baseline md:gap-2" title={d == null ? undefined : 'Log loss, model minus market'}>
            <span aria-hidden="true" className={MICRO}>
                vs mkt
            </span>
            <span className={cn('text-body font-bold tabular-nums', tone)}>{shownD ?? '—'}</span>
            <span className="sr-only">{d == null ? 'no market prices' : `log loss vs market${d < 0 ? ', better' : d > 0 ? ', worse' : ''}`}, </span>
        </span>
    );
    return (
        <li data-day={day.date} className={DAY_LI}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={onToggle}
                className={cn(
                    'grid w-full grid-cols-[minmax(0,1fr)_auto_auto_1.25rem] items-center gap-x-3 px-3 py-2 text-left transition-colors md:px-4',
                    DAY_H,
                    COLS,
                    open ? 'bg-surface-3 hover:bg-line' : 'bg-surface-2/70 hover:bg-line/80',
                )}
            >
                <span className="flex min-w-0 flex-col gap-0.5 md:col-span-2">
                    <span className="whitespace-nowrap text-body font-bold text-fg-1">{dayLabel(day.date)}</span>
                    <span className="sr-only">, </span>
                    <span className={MICRO}>
                        {s.picks} {s.picks === 1 ? 'game' : 'games'}
                    </span>
                    <span className="sr-only">, </span>
                </span>
                <span className="flex min-w-0 items-baseline gap-2.5 md:items-center">
                    <span className="whitespace-nowrap font-display text-title font-bold tabular-nums text-fg-1">
                        <span className="sr-only">Record </span>
                        {s.hits}-{misses}
                        <span className="sr-only">, </span>
                    </span>
                    <span className="text-body tabular-nums text-fg-2">
                        {hitPct}
                        <span className="sr-only"> right, </span>
                    </span>
                    {phone ? null : (
                        <span aria-hidden="true" className="hidden min-w-0 flex-wrap items-center gap-[3px] lg:flex">
                            {day.picks.map(g => (
                                <span key={g.id} className={cn('h-2 w-2 rounded-full', isCorrect(g) ? 'bg-pos/80' : 'bg-neg/80')} />
                            ))}
                        </span>
                    )}
                </span>
                {phone ? null : (
                    <span className="hidden items-baseline justify-center gap-2 md:flex">
                        <span aria-hidden="true" className={MICRO}>
                            Goals
                        </span>
                        <span className="text-body tabular-nums text-fg-2">
                            <span className="sr-only">goals error </span>
                            {s.totalGoalsMae == null ? '—' : `±${s.totalGoalsMae.toFixed(1)}`}
                            <span className="sr-only">, </span>
                        </span>
                    </span>
                )}
                <span className="hidden md:block md:justify-self-start">{ll}</span>
                {phone ? null : (
                    <span className="hidden min-w-0 items-center gap-2 md:flex">
                        <span aria-hidden="true" className={MICRO}>
                            Avg
                        </span>
                        {s.avgConfidence == null ? (
                            <span className="text-fg-3">—</span>
                        ) : (
                            <>
                                <span aria-hidden="true" className="relative h-1.5 w-full max-w-[4.5rem] rounded-full bg-line">
                                    <span className="absolute inset-y-0 left-0 rounded-full bg-fg-2/70" style={{ width: `${Math.max(4, Math.min(100, ((s.avgConfidence - 50) / 30) * 100))}%` }} />
                                </span>
                                <span className="w-10 shrink-0 text-right text-body font-bold tabular-nums text-fg-1">
                                    <span className="sr-only">average confidence </span>
                                    {s.avgConfidence.toFixed(0)}%
                                </span>
                            </>
                        )}
                    </span>
                )}
                {/* Phones show the day's units in place of the log loss vs the market. */}
                <span className="flex flex-col items-end justify-self-end leading-none">
                    <span aria-hidden="true" className={cn(MICRO, 'md:hidden')}>
                        Units
                    </span>
                    <UnitsCell units={s.units} bold />
                </span>
                <svg aria-hidden="true" viewBox="0 0 16 16" className={cn('h-3.5 w-3.5 text-fg-2 transition-transform', open && 'rotate-180')}>
                    <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
            {open ? (
                <ul id={listId} aria-label={`Picks, ${dayLabel(day.date)}`} className="border-t border-line/60">
                    {children}
                </ul>
            ) : (
                <div id={listId} hidden />
            )}
        </li>
    );
}

function GameRowItem({ game: g, open, onToggle, showLegacy }: { game: GradedGame; open: boolean; onToggle: () => void; showLegacy?: boolean }) {
    const pick = pickOf(g);
    const ok = isCorrect(g);
    const bet = pickUnits(g);
    const homeWon = g.homeScore > g.awayScore;
    const detailId = `pick-${g.id}`;
    const hasXg = g.homeXg != null && g.awayXg != null;
    const tags = (
        <>
            {g.decision !== 'REG' ? <span className="text-micro text-fg-3">{g.decision}</span> : null}
            {g.type === '03' ? <span className="rounded-chip border border-playoff/50 px-1 text-micro text-playoff">PO</span> : null}
            {g.retro ? (
                <abbr title="Back-filled after the game, not in the report card" className="rounded-chip border border-dashed border-warn/60 px-1 text-micro text-warn no-underline">
                    BF
                </abbr>
            ) : null}
            {showLegacy && g.legacy ? (
                <abbr title="Published by the previous site model" className="rounded-chip border border-line-strong px-1 text-micro text-fg-2 no-underline">
                    LEGACY
                </abbr>
            ) : null}
        </>
    );
    const final = (
        <span className="flex min-w-0 items-center gap-2.5 text-body md:max-lg:flex-wrap md:max-lg:gap-x-1.5 md:max-lg:gap-y-1">
            <Crest tri={g.away} size={28} className="drop-shadow-none" />
            <span className={cn('w-9 font-bold', !homeWon ? 'text-fg-1' : 'text-fg-3')}>{g.away}</span>
            <span className={cn('w-4 text-right font-display text-title font-bold tabular-nums', !homeWon ? 'text-fg-1' : 'text-fg-3')}>{g.awayScore}</span>
            <span className="text-fg-3">–</span>
            <span className={cn('w-4 font-display text-title font-bold tabular-nums', homeWon ? 'text-fg-1' : 'text-fg-3')}>{g.homeScore}</span>
            <span className={cn('w-9 font-bold', homeWon ? 'text-fg-1' : 'text-fg-3')}>{g.home}</span>
            <Crest tri={g.home} size={28} className="drop-shadow-none" />
            <span className="flex items-center gap-1.5">{tags}</span>
        </span>
    );
    const predicted = hasXg ? (
        <span className="flex items-baseline justify-center gap-2 tabular-nums text-fg-2">
            <span className="w-10 text-right text-body">{g.awayXg!.toFixed(1)}</span>
            <span className="text-fg-3">–</span>
            <span className="w-10 text-body">{g.homeXg!.toFixed(1)}</span>
            <span className="sr-only">
                projected goals {g.away} then {g.home}
            </span>
        </span>
    ) : (
        <span className="text-center text-fg-3">—</span>
    );
    return (
        <li className={cn(ROW_LI, open && '!bg-surface-2')}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={detailId}
                onClick={onToggle}
                className={cn(
                    'grid w-full grid-cols-[2rem_minmax(0,1fr)_1.25rem] items-center gap-x-3 gap-y-2 px-3 py-3.5 text-left text-body transition-colors hover:bg-line/80 md:gap-x-3 md:px-4 coarse:min-h-11',
                    COLS,
                )}
            >
                <span
                    aria-hidden="true"
                    className={cn('flex h-7 w-7 items-center justify-center rounded-full text-body font-bold md:row-auto', ok ? 'bg-pos/15 text-pos' : 'bg-neg/15 text-neg')}
                >
                    {ok ? '✓' : '✕'}
                </span>
                <span className="hidden text-fg-3 md:block">{shortDate(g.date)}</span>
                {/* Phone: the matchup, then a line with date, projected score, pick and confidence. */}
                <span className="flex min-w-0 flex-col gap-2.5 md:hidden">
                    {final}
                    <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-caption text-fg-3">
                        <span className="whitespace-nowrap tabular-nums">
                            {shortDate(g.date)}
                            {hasXg ? (
                                <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="uppercase">xG</span> {g.awayXg!.toFixed(1)} – {g.homeXg!.toFixed(1)}
                                </>
                            ) : null}
                        </span>
                        <span className="flex items-center gap-2 whitespace-nowrap">
                            <span className="sr-only">Pick</span>
                            <Crest tri={pick} size={22} className="drop-shadow-none" />
                            <span className="font-bold text-fg-1">{pick}</span>
                            <ConfBar prob={pickProb(g)} ok={ok} bar="w-12" />
                            {bet ? <UnitsCell units={bet.units} /> : null}
                        </span>
                    </span>
                </span>
                <span className="hidden min-w-0 md:block">{final}</span>
                <span className="hidden md:block">{predicted}</span>
                <span className="hidden items-center gap-2 whitespace-nowrap md:flex">
                    <span className="sr-only">Pick</span>
                    <Crest tri={pick} size={24} className="drop-shadow-none" />
                    <span className="font-bold text-fg-1">{pick}</span>
                </span>
                <span className="hidden md:block">
                    <ConfBar prob={pickProb(g)} ok={ok} />
                    <span className="sr-only">{ok ? '— right' : '— wrong'}. Details for {g.away} at {g.home}, {shortDate(g.date)}</span>
                </span>
                <span className="hidden justify-self-end md:block">
                    <UnitsCell units={bet?.units ?? null} />
                </span>
                <svg aria-hidden="true" viewBox="0 0 16 16" className={cn('h-3.5 w-3.5 text-fg-3 transition-transform', open && 'rotate-180')}>
                    <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
            {open ? (
                <dl id={detailId} className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line px-4 py-3 text-caption sm:grid-cols-6">
                    <Detail label={`Model ${g.home}`} value={`${g.homeProb.toFixed(1)}%`} />
                    <Detail label={`Mkt ${g.home}`} value={g.placeholderOdds ? 'Placeholder' : g.marketProb != null ? `${g.marketProb.toFixed(1)}%` : '—'} />
                    <Detail label="xG" value={hasXg ? `${g.away} ${g.awayXg!.toFixed(2)} · ${g.home} ${g.homeXg!.toFixed(2)}` : '—'} />
                    <Detail label="Brier · LL" value={`${Number.isFinite(g.brier) ? g.brier.toFixed(3) : '—'} · ${Number.isFinite(g.logLoss) ? g.logLoss.toFixed(3) : '—'}`} />
                    <Detail label="Frozen" value={g.retro ? 'Back-filled' : g.snapshotUtc ? (formatTime(g.snapshotUtc, 'datetime') ?? 'Pregame') : 'Pregame'} />
                    <div>
                        <dt className="label">Game</dt>
                        <dd className="mt-1">
                            <Link href={`/games/${g.id}`} className="inline-flex min-h-6 items-center gap-1 font-bold uppercase tracking-label text-brand hover:underline coarse:min-h-11">
                                Full page
                                <svg viewBox="0 0 8 8" className="h-2 w-2" aria-hidden="true">
                                    <path d="M2.5 1 6 4 2.5 7" fill="none" stroke="currentColor" strokeWidth="1.4" />
                                </svg>
                            </Link>
                        </dd>
                    </div>
                </dl>
            ) : (
                <div id={detailId} hidden />
            )}
        </li>
    );
}

function ExcludedList({ games }: { games: ExcludedGame[] }) {
    const groups = new Map<string, ExcludedGame[]>();
    for (const g of games) groups.set(g.reason, [...(groups.get(g.reason) ?? []), g]);
    return (
        <div className={cn(STRIP, 'flex flex-col gap-1.5')}>
            {[...groups.entries()].map(([reason, list]) => (
                <StripGroup
                    key={reason}
                    count={list.length}
                    label={
                        <p className="label">
                            <GlossLink term="no-pick" desc={reason}>
                                No pregame pick
                            </GlossLink>{' '}
                            · {list.length}
                        </p>
                    }
                >
                    {list.map(g => (
                        <li key={g.id} className="flex items-center gap-1.5">
                            <span className="text-fg-3">{shortDate(g.date)}</span>
                            <Crest tri={g.away} size={22} className="drop-shadow-none" />
                            {g.away} @ {g.home}
                            <Crest tri={g.home} size={22} className="drop-shadow-none" />
                        </li>
                    ))}
                </StripGroup>
            ))}
        </div>
    );
}

/** Finals whose forecast sat within 1 pt of 50: graded for Brier and log loss, but not picks. */
function NoLeanList({ games }: { games: GradedGame[] }) {
    return (
        <div data-testid="no-lean" className={STRIP}>
            <StripGroup
                count={games.length}
                label={
                    <p className="label">
                        <GlossLink term="no-lean" desc="Forecast within 1 point of 50%, not graded as a pick">
                            No lean
                        </GlossLink>{' '}
                        · {games.length}
                    </p>
                }
            >
                {games.map(g => (
                    <li key={g.id} className="flex items-center gap-1.5" title={`Pregame ${g.home} ${g.homeProb.toFixed(1)}%`}>
                        <span className="text-fg-3">{shortDate(g.date)}</span>
                        <Crest tri={g.away} size={22} className="drop-shadow-none" />
                        {g.away} {g.awayScore}
                        <span className="text-fg-3">@</span>
                        <Crest tri={g.home} size={22} className="drop-shadow-none" />
                        {g.home} {g.homeScore}
                    </li>
                ))}
            </StripGroup>
        </div>
    );
}

/** Strips longer than this fold behind their count on phones (a tap opens them); md and up always list every game. */
const FOLD_N = 4;

function StripGroup({ label, count, children }: { label: React.ReactNode; count: number; children: React.ReactNode }) {
    const [open, setOpen] = React.useState(false);
    const listId = React.useId();
    const folds = count > FOLD_N;
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {label}
            {folds ? (
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={listId}
                    aria-label={open ? 'Hide games' : 'Show games'}
                    onClick={() => setOpen(o => !o)}
                    className="-my-2.5 -mr-2 ml-auto inline-flex h-11 w-11 items-center justify-center text-fg-2 md:hidden"
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16" className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')}>
                        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
            ) : null}
            <ul id={listId} className={cn('flex flex-wrap gap-x-4 gap-y-1 text-caption text-fg-2', folds && !open && 'max-md:hidden')}>
                {children}
            </ul>
        </div>
    );
}

/** Reserves one strip row while the picks load, so nothing below moves. */
function StripPlaceholder() {
    return (
        <div aria-hidden="true" className={cn(STRIP, 'invisible')}>
            <p className="label min-h-6">No lean</p>
        </div>
    );
}

/**
 * Loading placeholder with the list's own box model (toolbar panel, KPI strip, header
 * row, one phone/desktop-height row per expected pick up to a page, the More button), so the rows
 * replace it without moving anything below.
 */
function ListSkeleton({ heading, days, more, after }: { heading?: React.ReactNode; days: number; more: boolean; after: React.ReactNode }) {
    if (!days) {
        return (
            <div aria-busy="true" className="flex flex-col gap-2">
                {heading}
                <p className="label invisible">0 graded</p>
                {after}
            </div>
        );
    }
    return (
        <div aria-busy="true" className="flex flex-col gap-2">
            <div aria-hidden="true" className="panel invisible flex items-center gap-x-4 px-3 py-2">
                <span className={cn(SELECT, 'inline-block w-24')} />
                <Segmented label="Result" size="sm" value="all" onChange={() => {}} options={RESULT_OPTIONS} className={RESULT_SEG} optionClassName={RESULT_OPT} />
            </div>
            {heading}
            <div aria-hidden="true" className="invisible">
                <KpiStrip s={summarize([])} />
            </div>
            <ul aria-hidden="true" className={LIST_UL}>
                <li className="hidden h-[34px] border-b border-line md:block" />
                {Array.from({ length: days }, (_, i) => (
                    <li key={i} className={DAY_LI}>
                        <div className={DAY_H} />
                    </li>
                ))}
            </ul>
            {more ? (
                <span aria-hidden="true" className={cn(MORE_BTN, 'invisible')}>
                    More
                </span>
            ) : null}
            {after}
        </div>
    );
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex min-w-0 flex-col">
            <dt className="text-micro uppercase tracking-[0.12em] text-fg-3">{label}</dt>
            <dd className="truncate font-semibold text-fg-1">{value}</dd>
        </div>
    );
}
