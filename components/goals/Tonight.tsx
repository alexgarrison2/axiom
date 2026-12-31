'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLiveScores, type LiveScores } from '@/hooks/useLiveScores';
import type { LiveMap } from '@/lib/matchup/lifecycle';
import type { TickerGame } from '@/lib/matchup/ticker';
import { GoalStrip } from './GoalStrip';

const TonightContext = createContext<{ date: string; scores: LiveScores } | null>(null);

/** Live scores of one slate day: tonight's from the poll the goal strip runs on, another day's from its own. */
export function useDayScores(date: string | null, games: Parameters<typeof useLiveScores>[1]): LiveScores {
    const tonight = useContext(TonightContext);
    const shared = tonight?.date === date ? tonight : null;
    const own = useLiveScores(shared ? null : date, games);
    return shared?.scores ?? own;
}

/**
 * Tonight's scores, polled once for the whole home page, and the strip of
 * tonight's goals above it, whichever day the page is on.
 */
export function Tonight({ date, games, initial, children }: { date: string; games: TickerGame[]; initial: LiveMap | null; children: ReactNode }) {
    const scores = useLiveScores(date, games);
    const live = useMemo(() => ({ ...initial, ...scores.live }), [initial, scores.live]);
    const value = useMemo(() => ({ date, scores }), [date, scores]);
    return (
        <TonightContext.Provider value={value}>
            <GoalStrip games={games} live={live} opened={scores.order} />
            {children}
        </TonightContext.Provider>
    );
}
