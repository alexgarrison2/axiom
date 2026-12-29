'use client';

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Prediction } from '@/types/prediction';
import { biggestGames, findImplication, type GameImplicationsData } from '@/utils/implications';
import { MatchupCard } from '@/components/matchup/MatchupCard';
import { ArchiveCard } from '@/components/matchup/ArchiveCard';
import { BiggestGames } from '@/components/matchup/SlateStrips';
import { PonyNight } from '@/components/pony/PonyNight';
import { BetsContext, DayBets } from '@/components/bets/context';
import { useBets } from '@/hooks/useBets';
import { useLiveScores } from '@/hooks/useLiveScores';
import { XL_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { cardAnchor, defaultDate, sortSlate, type LiveMap } from '@/lib/matchup/lifecycle';
import { bothOpeners } from '@/lib/matchup/pills';
import { hasPrediction } from '@/lib/matchup/edge';
import { railHeading, railLabel, slateDate, weekdayDate } from '@/lib/matchup/format';
import { slateRecord, slateTitle, type ArchiveSlate } from '@/lib/matchup/archive';
import { WinBarLegend } from '@/components/ui/win-bar';
import { READING_HREF } from '@/lib/matchup/glossary-links';
import { cn } from '@/lib/utils';
import styles from '@/components/matchup/slate.module.css';

export interface PredictionsViewerProps {
    predictions: Prediction[];
    implications: GameImplicationsData | null;
    playoffOdds: Record<string, number>;
    /** Slate date (Eastern, rolling over at 3:00 am ET: lib/matchup/format slateDate) when the page was rendered. */
    today: string;
    /** Date shown on first paint (from ?date= when valid, else the default slate). */
    initialDate: string | null;
    /** The URL named the date (don't re-derive "today" in the browser). */
    explicitDate?: boolean;
    /** Server-built slate for a date outside the prediction file (finals / schedule). */
    archive?: ArchiveSlate | null;
    /** Extra day chips (Yesterday while it has finals, or the requested off-file date). */
    extraDays?: { date: string; count: number }[];
    /** Playoff series scores keyed "AWAY|HOME" (postseason only). */
    series?: Record<string, { away: number; home: number }>;
    /** Server-fetched scores for the first slate when it has started (until the browser's own poll lands). */
    initialLive?: LiveMap | null;
}

const noopSubscribe = () => () => {};

/** False once the home slate has mounted in this document (see the deep-link effect). */
let firstMount = true;

/*
 * The desktop rail + pane (xl and up) is a second rendering of the slate. It
 * mounts in the browser only, once the viewport is wide enough: phones never
 * download its code, the Details tabs its pinned card opens, or its markup.
 * The Details chunk is fetched alongside it so the pane opens in one round trip.
 */
const SlatePane = lazy(() => Promise.all([import('@/components/matchup/SlatePane'), import('@/components/matchup/Details')]).then(([m]) => ({ default: m.SlatePane })));

/** Rail + pane placeholder at xl until the pane mounts: same columns, roughly the same heights, no content. */
function PaneSkeleton({ games, className }: { games: number; className?: string }) {
    return (
        <div aria-hidden="true" className={cn('grid-cols-[22.5rem_minmax(0,1fr)] items-start gap-4', className)}>
            <div className="panel motion-safe:animate-pulse" style={{ height: `calc(${games} * 128px + 40px)` }} />
            <div className="panel h-[65rem] motion-safe:animate-pulse" />
        </div>
    );
}

export default function PredictionsViewer({
    predictions,
    implications,
    playoffOdds,
    today: serverToday,
    initialDate,
    explicitDate = false,
    archive = null,
    extraDays = [],
    series,
    initialLive = null,
}: PredictionsViewerProps) {
    const router = useRouter();
    // A cached page may have been rendered on an earlier day: "today" is re-derived in the browser.
    const today = useSyncExternalStore(noopSubscribe, slateDate, () => serverToday);
    const [picked, setDate] = useState<string | null>(null);
    const [target, setTarget] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    // Server and hydration render false: the rail + pane is client-only (see SlatePane above).
    const wide = useMediaQuery(XL_QUERY);
    const dayNav = useRef<HTMLElement>(null);

    const dates = useMemo(() => [...new Set(predictions.map(p => p.date))].sort(), [predictions]);
    const date = picked ?? (explicitDate || today === serverToday ? initialDate : defaultDate(dates, today));
    const byId = useMemo(() => new Map(predictions.map(p => [p.id, p])), [predictions]);
    const dayGames = useMemo(() => {
        const games = predictions.filter(p => p.date === date);
        // Opening week: when every game is both teams' opener the chip says nothing.
        const allOpeners = games.length > 1 && games.every(bothOpeners);
        return allOpeners ? games.map(p => ({ ...p, slateAllOpeners: true })) : games;
    }, [predictions, date]);
    const polled = useLiveScores(date, dayGames);
    const bets = useBets(date);
    // The server's scores stand in for the first slate until the browser's own arrive (same feed).
    const early = date === initialDate ? initialLive : null;
    const live = useMemo(() => ({ ...early, ...polled.live }), [early, polled.live]);
    // A game that ends keeps its place while the page is being read.
    const slate = useMemo(() => sortSlate(dayGames, { ...early, ...polled.order }), [dayGames, early, polled.order]);
    // Until the first scores arrive the cards don't know a started game's score.
    const scoresPending = Object.keys(live).length === 0;
    const swings = useMemo(() => (date ? biggestGames(implications, date) : []), [implications, date]);
    const offFile = archive && archive.date === date ? archive : null;

    const chips = useMemo(() => {
        const m = new Map<string, number>(dates.map(d => [d, predictions.filter(p => p.date === d).length]));
        for (const x of extraDays) if (!m.has(x.date)) m.set(x.date, x.count);
        return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [dates, predictions, extraDays]);

    // User navigation pushes history (Back returns to the previous day); a
    // day already in the prediction file paints at once, others wait for the server.
    const pick = useCallback(
        (d: string) => {
            if (dates.includes(d)) setDate(d);
            startTransition(() => router.push(`/?date=${d}`, { scroll: false }));
        },
        [router, dates],
    );

    // Deep link to a card: /#van-edm or /?date=…#van-edm scrolls to and highlights it.
    const jump = useCallback(
        (d: string, anchor: string) => {
            setDate(d);
            setTarget(anchor);
            // The URL names the day only: no hash for Back to re-apply (same as a handled deep link).
            if (new URLSearchParams(window.location.search).get('date') !== d || window.location.hash) router.replace(`/?date=${d}`, { scroll: false });
        },
        [router],
    );

    useEffect(() => {
        // A deep link jumps once. Coming back to its history entry (Back from a game page, a
        // reload) restores the reader's own scroll position instead of jumping to the card again.
        // The document's navigation type only speaks for the first mount (a full load from Back).
        const nav = firstMount ? (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined) : undefined;
        firstMount = false;
        const revisit = (history.state as { hashHandled?: boolean } | null)?.hashHandled === true || nav?.type === 'back_forward';
        const onHash = (e?: HashChangeEvent) => {
            const a = window.location.hash.slice(1).toLowerCase();
            if (!/^[a-z]{3}-[a-z]{3}$/.test(a)) return;
            if (!e && revisit) return;
            // Handled: the hash leaves the URL, so Back to this entry restores the reader's scroll
            // instead of the browser jumping to the card again.
            history.replaceState({ ...(history.state as object | null), hashHandled: true }, '', window.location.pathname + window.location.search);
            const p = predictions.find(x => cardAnchor(x) === a && (!window.location.search.includes('date=') || x.date === new URLSearchParams(window.location.search).get('date')));
            if (p) {
                setDate(p.date);
                setTarget(a);
            } else if (document.getElementById(a)) {
                setTarget(a);
            }
        };
        onHash();
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, [predictions]);

    useEffect(() => {
        if (!target) return;
        const el = document.getElementById(target);
        if (!el) return;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
        const t = window.setTimeout(() => setTarget(null), 2400);
        // Phones: the page can still grow under the jump (the Pony Score night loads below the
        // slate), which clamps the first scroll short of the card, and the cards' entrance rise
        // (≤680ms) moves the target while it is measured. Re-aim while the card is highlighted,
        // unless the reader has started scrolling themselves.
        let touched = false;
        const stop = () => (touched = true);
        const phone = window.matchMedia?.('(max-width: 1023.98px)').matches;
        const aim = () => {
            if (!touched) el.scrollIntoView({ block: 'start', behavior: 'auto' });
        };
        const ro = phone && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(aim) : null;
        ro?.observe(document.body);
        const settled = phone ? window.setTimeout(aim, 720) : undefined;
        window.addEventListener('touchstart', stop, { passive: true });
        window.addEventListener('wheel', stop, { passive: true });
        window.addEventListener('keydown', stop);
        return () => {
            window.clearTimeout(t);
            window.clearTimeout(settled);
            ro?.disconnect();
            window.removeEventListener('touchstart', stop);
            window.removeEventListener('wheel', stop);
            window.removeEventListener('keydown', stop);
        };
    }, [target, date]);

    // A day chip off the end of the row (a deep-linked date) is scrolled into view, sideways only.
    useEffect(() => {
        const nav = dayNav.current;
        const chip = nav?.querySelector<HTMLElement>('[aria-current="date"]');
        if (!nav || !chip || nav.scrollWidth <= nav.clientWidth) return;
        const pad = 16;
        const n = nav.getBoundingClientRect();
        const c = chip.getBoundingClientRect();
        if (c.right > n.right - pad) nav.scrollLeft += c.right - n.right + pad;
        else if (c.left < n.left + pad) nav.scrollLeft -= n.left + pad - c.left;
    }, [date]);

    // Client-side day changes keep the tab title in step with the server's dated title.
    useEffect(() => {
        if (date) document.title = slateTitle(date, today);
    }, [date, today]);

    const next = date ? chips.map(([d]) => d).find(d => d > date && dates.includes(d)) : null;
    const nextCount = next ? predictions.filter(p => p.date === next).length : 0;
    const headDate = date ?? today;
    // Coin flips (within 1 pt of 50) show NO LEAN and are not the model's picks.
    const record = slateRecord(offFile?.games ?? []);
    const right = record.right;
    const legend = !offFile && slate.some(p => hasPrediction(p));

    return (
        <BetsContext.Provider value={bets}>
        <div className="flex flex-col gap-4">
            {/* Date rail: heading · day chips · legend. Phones: heading + legend, chips on their own row. */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 md:gap-x-5">
                <h1 className="heading-page order-1 whitespace-nowrap">
                    <span className="sr-only">NHL predictions for </span>
                    {railHeading(headDate, today)}
                </h1>
                {/* Phones: the chip row runs to the screen edges, so a chip cut by the edge says the row scrolls. */}
                <nav ref={dayNav} aria-label="Game day" className="order-3 -mx-4 w-[calc(100%+2rem)] min-w-0 overflow-x-auto py-1 scrollbar-hide md:order-2 md:-mx-1 md:w-auto md:px-1">
                    {/* The gutter is the list's own padding so the row also scrolls clear of the right edge. */}
                    <ul className="flex w-max items-center gap-2 px-4 md:w-auto md:px-0">
                        {chips.map(([d, n]) => {
                            const on = d === date;
                            return (
                                <li key={d}>
                                    <a
                                        href={`/?date=${d}`}
                                        aria-current={on ? 'date' : undefined}
                                        onClick={e => {
                                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                                            e.preventDefault();
                                            if (!on) pick(d);
                                        }}
                                        className={cn(
                                            'flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-caption font-medium uppercase tracking-[0.1em] transition-colors coarse:min-h-10 md:gap-2 md:px-3.5 md:tracking-chip',
                                            on
                                                ? 'border-brand/60 text-brand shadow-[inset_0_0_12px_rgba(41,231,255,.12),0_0_16px_rgba(41,231,255,.18)]'
                                                : 'border-line text-fg-3 hover:border-line-strong hover:text-fg-1',
                                        )}
                                    >
                                        {railLabel(d, today)}
                                        <b className={cn('font-bold tabular-nums', on ? 'text-brand' : 'text-fg-3')}>{n}</b>
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                </nav>
                <div className="order-2 ml-auto flex items-center gap-4 md:order-3">
                    {record.graded ? (
                        <span className="text-micro uppercase tracking-wide text-fg-3">
                            Picks{' '}
                            <b className="font-bold tabular-nums text-fg-1">
                                {right}-{record.graded - right}
                            </b>
                        </span>
                    ) : null}
                    {legend ? <WinBarLegend href={READING_HREF} className="gap-3 md:gap-4" /> : null}
                </div>
            </div>

            <div className={cn('flex flex-col gap-4 transition-opacity', pending && 'opacity-60')} aria-busy={pending || undefined}>
                {offFile ? null : <BiggestGames swings={swings} byId={byId} onJump={jump} />}

                {offFile && offFile.games.length ? (
                    <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 md:gap-4" aria-label={`Games, ${weekdayDate(headDate)}`}>
                        {offFile.games.map((g, i) => (
                            <li key={g.id} className={styles.rise} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                                <ArchiveCard g={g} highlighted={target === `${g.away.tri}-${g.home.tri}`.toLowerCase()} />
                            </li>
                        ))}
                    </ul>
                ) : slate.length ? (
                    <>
                        <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 md:gap-4 xl:hidden" aria-label={`Games, ${weekdayDate(headDate)}`}>
                            {slate.map((p, i) => (
                                <li key={p.id} className={styles.rise} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                                    <MatchupCard
                                        p={p}
                                        live={live[p.id] ?? null}
                                        implication={findImplication(implications, p.home.team.triCode, p.away.team.triCode)}
                                        playoffOdds={playoffOdds}
                                        highlighted={target === cardAnchor(p)}
                                        seriesScore={series?.[`${p.away.team.triCode}|${p.home.team.triCode}`] ?? null}
                                        scorePending={scoresPending}
                                    />
                                </li>
                            ))}
                        </ul>
                        {wide ? (
                            <Suspense fallback={<PaneSkeleton games={slate.length} className="hidden xl:grid" />}>
                                <div className="hidden xl:block">
                                    <SlatePane slate={slate} live={live} implications={implications} playoffOdds={playoffOdds} series={series} focusAnchor={target} heading={weekdayDate(headDate)} />
                                </div>
                            </Suspense>
                        ) : (
                            <PaneSkeleton games={slate.length} className="hidden xl:grid" />
                        )}
                    </>
                ) : (
                    <div className="panel flex flex-col items-center gap-2 border-dashed px-6 py-10 text-center">
                        <p className="heading-section">{offFile && !offFile.scheduleKnown ? 'Schedule unavailable' : 'No games'}</p>
                        {next ? (
                            <a
                                href={`/?date=${next}`}
                                onClick={e => {
                                    e.preventDefault();
                                    pick(next);
                                }}
                                className="mt-1 inline-flex min-h-8 items-center gap-2 rounded-full border border-line px-3.5 text-caption font-medium uppercase tracking-chip text-brand hover:border-brand/60"
                            >
                                Next · {weekdayDate(next)} · {nextCount} <span aria-hidden="true">→</span>
                            </a>
                        ) : null}
                    </div>
                )}
                {bets.slips.length ? <DayBets bets={bets} /> : null}
                <PonyNight date={headDate} />
            </div>
        </div>
        </BetsContext.Provider>
    );
}
