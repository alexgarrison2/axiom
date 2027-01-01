'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Crest } from '@/components/ui/crest';
import { teamColor } from '@/components/ui/team-color';
import type { LiveMap } from '@/lib/matchup/lifecycle';
import { openTicker, sayGoal, settleTicker, updateTicker, type TickerGame, type TickerGoal } from '@/lib/matchup/ticker';
import { holdPage, prefersReducedMotion, scrollBehavior } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import styles from './goals.module.css';

/** More than the widest screen fits; the rest are a swipe away. */
const MAX = 16;
/** How long a new, corrected or disallowed goal stays marked. */
const MARKED_MS = 12_000;

function Goal({ g }: { g: TickerGoal }) {
    const them = g.side === 'away' ? 'home' : 'away';
    const gone = g.mark === 'gone';
    return (
        <Link href={`/games/${g.game.id}`} prefetch={false} className="flex h-full items-center gap-1.5 pl-3 pr-5 focus-visible:!-outline-offset-2">
            <span className="sr-only">{sayGoal(g)}</span>
            <Crest tri={g.game[g.side].tri} src={g.game[g.side].logoUrl} size={38} className={cn('h-[38px] w-[38px] drop-shadow-none', styles.crest)} />
            <span aria-hidden="true" className="flex flex-col items-center whitespace-nowrap text-micro leading-[14px]">
                <span className={cn('text-[18px] font-bold leading-[18px]', gone && 'text-fg-1 line-through')}>
                    <span className="text-fg-1">{g[g.side]}</span>–{g[them]}
                </span>
                {g.when}
            </span>
            <Crest tri={g.game[them].tri} src={g.game[them].logoUrl} size={24} className="h-6 w-6 opacity-85 drop-shadow-none" />
            <span aria-hidden="true" className={cn('ml-1.5 flex flex-col whitespace-nowrap text-micro', styles.names)}>
                <span className="flex items-baseline gap-1.5 text-body-sm font-bold leading-[17px] text-fg-1">
                    {g.who}
                    {g.tags.map(t => (
                        <span key={t} className={cn('text-micro leading-none', t === 'PP' ? 'text-[var(--pp)]' : t === 'SH' ? 'text-[var(--pk)]' : 'text-fg-1')}>
                            {t}
                        </span>
                    ))}
                </span>
                {gone ? <span className="font-bold text-fg-1">No goal</span> : g.assists.join(', ') || (g.when === 'SO' ? 'Shootout' : g.pending ? '\u00a0' : 'Unassisted')}
            </span>
        </Link>
    );
}

/**
 * The night's latest goals in a strip pinned under the app bar, newest first.
 * Nothing at all until there is one. A goal that comes in slides the rest along
 * and flashes in its team's colour; one taken back goes red and leaves; a
 * corrected scorer or assist blinks. `opened` changes when the page opens or
 * comes back after a while: the goals are then all put in order, none as news.
 *
 * While it is there `--appbar-h` includes it (globals.css, by its id), so
 * everything pinned or scrolled to under the app bar clears it.
 */
export function GoalStrip({ games, live, opened }: { games: TickerGame[]; live: LiveMap; opened: LiveMap }) {
    const [seen, setSeen] = useState({ games, live, opened });
    const [list, setList] = useState(() => openTicker(games, live));
    if (seen.live !== live || seen.games !== games) {
        setSeen({ games, live, opened });
        setList(seen.opened === opened ? updateTicker(list, games, live) : openTicker(games, live));
    }

    useEffect(() => {
        if (!list.some(g => g.mark)) return;
        const t = window.setTimeout(() => setList(settleTicker), MARKED_MS);
        return () => window.clearTimeout(t);
    }, [list]);

    const row = useRef<HTMLOListElement>(null);
    const shown = list.length > 0;
    const was = useRef(shown);
    // The first goal of the night, on an open page: the strip comes in over the page and what is being read stays
    // where it is. A page at its very top then glides down to make room.
    useLayoutEffect(() => {
        const came = shown && !was.current;
        was.current = shown;
        if (!came) return;
        const release = holdPage();
        const top = window.scrollY <= 0;
        window.scrollBy({ top: row.current!.parentElement!.offsetHeight, behavior: 'instant' });
        if (top) window.scrollTo({ top: 0, behavior: scrollBehavior() });
        requestAnimationFrame(release);
    }, [shown]);

    // The goals slide to their new places.
    const places = useRef(new Map<string, number>());
    useLayoutEffect(() => {
        const items = [...(row.current?.children ?? [])] as HTMLElement[];
        const before = places.current;
        places.current = new Map(items.map(li => [li.dataset.goal!, li.offsetLeft]));
        if (!before.size) return;
        const first = items.find(li => before.has(li.dataset.goal!));
        const pushed = first ? first.offsetLeft - before.get(first.dataset.goal!)! : 0;
        if (pushed > 0) row.current!.scrollTo({ left: 0, behavior: scrollBehavior() });
        if (prefersReducedMotion()) return;
        for (const li of items) {
            const from = (before.get(li.dataset.goal!) ?? li.offsetLeft - Math.max(0, pushed)) - li.offsetLeft;
            if (from) li.animate([{ transform: `translateX(${from}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        }
    }, [list]);

    return (
        <>
            <p role="status" className="sr-only">
                {list
                    .filter(g => g.mark)
                    .map(sayGoal)
                    .join(' ')}
            </p>
            {shown ? (
                <section id="goal-strip" aria-label="Latest goals" className={styles.strip}>
                    <ol ref={row} className={cn('page scrollbar-hide xl:max-w-[1620px] xl:px-8', styles.row)}>
                        {list.slice(0, MAX).map(g => (
                            <li key={g.id} data-goal={g.id} data-mark={g.mark} className={styles.goal} style={{ '--team': teamColor(g.game[g.side].tri) } as CSSProperties}>
                                <Goal g={g} />
                            </li>
                        ))}
                    </ol>
                </section>
            ) : null}
        </>
    );
}
