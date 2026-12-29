import { useEffect, useMemo, useState } from 'react';
import { ownerHint } from '@/lib/bets/hint';
import { cardGames, type Placed } from '@/lib/bets/order';
import type { BetsPayload, GradedSlip } from '@/lib/bets/types';
import { REORDER_AFTER_MS } from '@/lib/fresh';
import type { LiveMap } from '@/lib/matchup/lifecycle';

export interface Bets {
    /** The slate day. */
    date: string;
    /** In the order the page opened with: the likeliest to cash first, as of then. */
    slips: GradedSlip[];
    /** Clock and score of the games they are on. */
    games: LiveMap;
    /** The legs each game's card shows. */
    byGame: ReadonlyMap<string, Placed[]>;
}

export const NO_BETS: Bets = { date: '', slips: [], games: {}, byGame: new Map() };

interface Loaded extends BetsPayload {
    date: string;
    at: number;
    /** The slips as they stood when their order was set. */
    first: GradedSlip[];
}

/** An update keeps the order it finds, unless it is another day, a slip came or went, or the page was away for a while. */
function load(prev: Loaded | null, date: string, at: number, body: BetsPayload): Loaded {
    const holds = prev?.date === date && at - prev.at < REORDER_AFTER_MS && prev.first.length === body.slips.length && body.slips.every(s => prev.first.some(f => f.id === s.id));
    return { ...body, date, at, first: holds ? prev.first : body.slips };
}

/**
 * The owner's bets for one slate day.
 * Makes no request at all unless this browser has logged in (/me). Polls at
 * the pace the server asks for (15s while a game is on), pauses while the tab
 * is hidden and catches up when it returns.
 */
export function useBets(date: string | null): Bets {
    const [data, setData] = useState<Loaded | null>(null);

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
                    const at = Date.now();
                    wait = body.poll;
                    setData(prev => load(prev, date, at, body));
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
        const now = new Map(data.slips.map(s => [s.id, s]));
        const byGame = new Map<string, Placed[]>();
        const slips = data.first.map(was => {
            const slip = now.get(was.id)!;
            for (const g of slip.legs) for (const { gameId } of cardGames(g.leg)) byGame.set(gameId, [...(byGame.get(gameId) ?? []), { g, slip, was }]);
            return slip;
        });
        return { date: data.date, slips, games: data.games, byGame };
    }, [data, date]);
}
