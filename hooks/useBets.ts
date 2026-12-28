import { useEffect, useMemo, useState } from 'react';
import { ownerHint } from '@/lib/bets/hint';
import type { BetsPayload, GradedLeg, GradedSlip } from '@/lib/bets/types';

/** One leg on one game, with the slip it belongs to. */
export interface GameBet extends GradedLeg {
    slip: GradedSlip;
}

export type BetsByGame = ReadonlyMap<string, GameBet[]>;

const NONE: GradedSlip[] = [];

/**
 * The owner's bets for one slate day, by game id. Makes no request at all
 * unless this browser has logged in (/me). Polls at the pace the server asks
 * for (15s while a game is on), pauses while the tab is hidden and catches up
 * when it returns.
 */
export function useBets(date: string | null): BetsByGame {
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
                // Logged out (or the passcode changed): nothing to show or ask for.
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
        const m = new Map<string, GameBet[]>();
        for (const slip of slips) for (const l of slip.legs) m.set(l.leg.gameId, [...(m.get(l.leg.gameId) ?? []), { ...l, slip }]);
        return m;
    }, [slips]);
}
