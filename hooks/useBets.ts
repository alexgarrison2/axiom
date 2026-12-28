import { useEffect, useMemo, useState } from 'react';
import { ownerHint } from '@/lib/bets/hint';
import type { BetsPayload, GradedLeg, GradedSlip } from '@/lib/bets/types';

export type LegsByGame = ReadonlyMap<string, GradedLeg[]>;

const NONE: GradedSlip[] = [];

/**
 * The owner's bets for one slate day: the slips, and their legs by game id.
 * Makes no request at all unless this browser has logged in (/me). Polls at
 * the pace the server asks for (15s while a game is on), pauses while the tab
 * is hidden and catches up when it returns.
 */
export function useBets(date: string | null): { slips: GradedSlip[]; byGame: LegsByGame } {
    const [data, setData] = useState<{ date: string; slips: GradedSlip[] } | null>(null);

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
                    setData({ date, slips: body.slips });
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

    const slips = data && data.date === date ? data.slips : NONE;
    return useMemo(() => {
        const byGame = new Map<string, GradedLeg[]>();
        for (const l of slips.flatMap(s => s.legs)) for (const g of l.leg.games) byGame.set(g.gameId, [...(byGame.get(g.gameId) ?? []), l]);
        return { slips, byGame };
    }, [slips]);
}
