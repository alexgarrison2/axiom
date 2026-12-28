import { useEffect, useMemo, useState } from 'react';
import { ownerHint } from '@/lib/bets/hint';
import type { BetsPayload, GradedLeg, GradedSlip } from '@/lib/bets/types';
import type { LiveMap } from '@/lib/matchup/lifecycle';

/** A leg and the slip it is on. */
export interface Placed {
    g: GradedLeg;
    slip: GradedSlip;
}

export interface Bets {
    /** The slate day. */
    date: string;
    slips: GradedSlip[];
    /** Clock and score of the games they are on. */
    games: LiveMap;
    /** The legs on each game. */
    byGame: ReadonlyMap<string, Placed[]>;
}

export const NO_BETS: Bets = { date: '', slips: [], games: {}, byGame: new Map() };

/**
 * The owner's bets for one slate day.
 * Makes no request at all unless this browser has logged in (/me). Polls at
 * the pace the server asks for (15s while a game is on), pauses while the tab
 * is hidden and catches up when it returns.
 */
export function useBets(date: string | null): Bets {
    const [data, setData] = useState<(BetsPayload & { date: string }) | null>(null);

    useEffect(() => {
        if (!date || !ownerHint()) return;
        const ctl = new AbortController();
        let timer: number | undefined;
        let wait = 15;

        const tick = async () => {
            window.clearTimeout(timer);
            if (document.visibilityState === 'hidden') return;
            try {
                const res = await fetch(`/api/bets?date=${date}`, { signal: ctl.signal });
                // Logged out (or the PIN changed): nothing to show or ask for.
                if (res.status === 401) return setData(null);
                if (res.ok) {
                    const body = (await res.json()) as BetsPayload;
                    wait = body.poll;
                    setData({ date, ...body });
                }
            } catch {
                /* network hiccup: keep the last numbers, the next tick retries */
            }
            if (ctl.signal.aborted) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(tick, wait * 1000);
        };

        const onVisibility = () => void tick();
        void tick();
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            ctl.abort();
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [date]);

    return useMemo(() => {
        if (!data || data.date !== date) return NO_BETS;
        const byGame = new Map<string, Placed[]>();
        for (const slip of data.slips) for (const g of slip.legs) for (const { gameId } of g.leg.games) byGame.set(gameId, [...(byGame.get(gameId) ?? []), { g, slip }]);
        return { date: data.date, slips: data.slips, games: data.games, byGame };
    }, [data, date]);
}
