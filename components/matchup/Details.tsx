'use client';

import { useEffect, useId, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { flushSync } from 'react-dom';
import type { Prediction } from '@/types/prediction';
import type { DetailsState } from './DetailsLoading';
import type { GameImplication } from '@/utils/implications';
import type { Phase } from '@/lib/matchup/lifecycle';
import { Segmented } from '@/components/ui/segmented';
import { loadGameDetails } from '@/lib/client-data';
import { appBarEnd, holdPage } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import { PreviewPanel } from './PreviewPanel';
import { LineupsPanel } from './LineupsPanel';
import { OddsPanel } from './OddsPanel';
import { NewsPanel } from './NewsPanel';

// The Props page's own board, fetched when its tab is first opened.
const PropsBoard = dynamic(() => import('@/components/props/PropsBoard'), { loading: () => <div aria-busy="true" className="h-[32rem] animate-pulse rounded-card bg-surface-2/60" /> });

export type Tab = 'preview' | 'lines' | 'odds' | 'props' | 'news';

export interface DetailsProps {
    p: Prediction;
    phase: Phase;
    implication: GameImplication | null;
    playoffOdds: Record<string, number>;
    onCollapse?: () => void;
    /** Controlled tab (the pane keeps it across games). */
    tab?: Tab;
    onTab?: (t: Tab) => void;
}

const TABS: { value: Tab; label: string }[] = [
    { value: 'preview', label: 'Preview' },
    { value: 'lines', label: 'Lines' },
    { value: 'odds', label: 'Odds' },
    { value: 'props', label: 'Props' },
    { value: 'news', label: 'News' },
];

/**
 * Expanded card body, mounted only while the card is open. Heavy data
 * (lineups, goalies, injuries, recent games, news) comes from one memoized
 * request shared by every card. The tabs stay pinned while a card's panel
 * scrolls by, so another tab or closing it is always one tap away.
 */
export default function Details({ p, phase, implication, onCollapse, tab: tabProp, onTab }: DetailsProps) {
    const [tabState, setTabState] = useState<Tab>('preview');
    const tab = tabProp ?? tabState;
    const bar = useRef<HTMLDivElement>(null);
    const setTab = (t: Tab) => {
        const release = holdPage();
        const { bottom, height } = bar.current!.getBoundingClientRect();
        flushSync(() => (onTab ?? setTabState)(t));
        // From halfway down one tab, the next starts at its top, right under the pinned tabs.
        const start = Math.max(bottom, appBarEnd() + height);
        const { top } = bar.current!.nextElementSibling!.getBoundingClientRect();
        if (top < start) window.scrollBy({ top: top - start, behavior: 'instant' });
        setTimeout(release, 100);
    };
    const [state, setState] = useState<DetailsState>({ status: 'loading' });
    const panelId = useId();
    const game = `${p.away.team.commonName} at ${p.home.team.commonName}`;

    useEffect(() => {
        let live = true;
        loadGameDetails(p.id).then(
            data => live && setState({ status: 'ready', data }),
            () => live && setState({ status: 'error' }),
        );
        return () => {
            live = false;
        };
    }, [p.id]);

    return (
        <div className="relative flex flex-col border-t border-dashed border-line px-3 pb-3 cq-md:px-4">
            <div ref={bar} className={cn('flex items-center gap-1 py-3', onCollapse && 'sticky top-[var(--appbar-end)] z-[3] -mx-3 bg-surface-1 px-3 cq-md:-mx-4 cq-md:px-4')}>
                <Segmented label={`${game} details`} options={TABS} value={tab} onChange={setTab} size="sm" block optionClassName="px-1 tracking-[0.06em] cq-md:px-3 cq-md:tracking-[0.12em]" />
                {onCollapse ? (
                    <button
                        type="button"
                        onClick={onCollapse}
                        aria-label={`Collapse ${game}`}
                        className="-mr-2 inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-control text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg-1 coarse:h-11"
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4">
                            <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </button>
                ) : null}
            </div>
            {/* No inner scroll box: the page scrolls, so a thumb never gets caught in a nested scroller. Isolated, so
                nothing pinned inside a panel (the Props names) ever slides over the tabs. */}
            <div
                id={panelId}
                role="region"
                aria-label={`${TABS.find(t => t.value === tab)?.label ?? 'Details'}: ${game}`}
                className="isolate -mx-3 overflow-x-clip px-3 cq-md:-mx-4 cq-md:px-4"
            >
                {tab === 'preview' ? <PreviewPanel p={p} phase={phase} state={state} implication={implication} /> : null}
                {tab === 'lines' ? <LineupsPanel p={p} state={state} /> : null}
                {tab === 'odds' ? <OddsPanel p={p} phase={phase} /> : null}
                {tab === 'props' ? <PropsBoard game={Number(p.id)} sticky={!onCollapse} /> : null}
                {tab === 'news' ? <NewsPanel p={p} state={state} /> : null}
            </div>
        </div>
    );
}
