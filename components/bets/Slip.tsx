import { legKey, money } from '@/lib/bets/format';
import type { GradedLeg, GradedSlip, Status } from '@/lib/bets/types';
import { dateFormatter } from '@/lib/format/time';
import { fmtClock, fmtOdds } from '@/lib/matchup/format';
import { liveClock, type LiveMap } from '@/lib/matchup/lifecycle';
import { Dot, GameLine, LegRow, isOn } from './legs';

export const isOpen = ({ status }: { status: Status }) => status === 'live' || status === 'pending';

/** Under an open leg: how far its game is, or its puck drop ("Tue 6:00 PM" on another day). */
function Timing({ g, games, date }: { g: GradedLeg; games: LiveMap; date: string }) {
    const { leg, startsAt } = g;
    if (!isOpen(g)) return null;
    const game = leg.games.length === 1 ? games[leg.games[0].gameId] : undefined;
    const day = startsAt && !leg.games.some(x => x.date === date) ? `${dateFormatter('en-US', { weekday: 'short' }).format(new Date(startsAt))} ` : '';
    const text = isOn(game) ? liveClock(game) : g.status === 'pending' && startsAt ? `${day}${fmtClock(startsAt)}` : null;
    if (!text) return null;
    return (
        <span className="flex items-center gap-2 text-micro tabular-nums text-fg-3">
            <GameLine game={isOn(game) ? game : undefined} className="flex-1" />
            <span className="min-w-14 text-right">{text}</span>
        </span>
    );
}

function Result({ slip }: { slip: GradedSlip }) {
    const win = slip.toWin == null ? null : money(slip.toWin);
    if (slip.status === 'won') return <span className="font-bold text-pos">Won{win ? ` ${win}` : ''}</span>;
    if (slip.status === 'lost') return <span className="text-neg">Lost {money(slip.stake)}</span>;
    if (slip.status === 'push') return <span className="text-fg-3">Refund {money(slip.stake)}</span>;
    return (
        <span className="text-fg-2">
            {money(slip.stake)} to win <b className="font-bold text-fg-1">{win ?? 'less'}</b>
        </span>
    );
}

/** One slip: price, a dot per leg, the money, and its legs. `except` is the leg it was opened from, already on screen. */
export function Slip({ slip, games, date, except }: { slip: GradedSlip; games: LiveMap; date: string; except?: GradedLeg }) {
    const parlay = slip.legs.length > 1;
    const legs = except ? slip.legs.filter(l => legKey(l.leg) !== legKey(except.leg)) : slip.legs;
    return (
        <li className="flex break-inside-avoid flex-col gap-2.5 border-t border-dashed border-line pb-4 pt-3">
            <div className="flex flex-wrap items-center gap-x-2 text-caption tabular-nums">
                <h3 className="text-body font-bold text-fg-1">{parlay ? 'Parlay' : 'Single'}</h3>
                <span className="text-fg-3">{fmtOdds(slip.odds)}</span>
                {parlay ? (
                    <span className="flex items-center gap-1">
                        {slip.legs.map((l, i) => (
                            <span key={i} className={l.status === 'won' ? 'text-pos' : l.status === 'lost' ? 'text-neg' : 'text-fg-3'}>
                                <Dot small on={!isOpen(l)} status={l.status} />
                            </span>
                        ))}
                        <span className="sr-only">
                            {slip.legs.filter(l => l.status === 'won').length} of {slip.legs.length} legs won
                        </span>
                    </span>
                ) : null}
                <span className="ml-auto">
                    <Result slip={slip} />
                </span>
            </div>
            {legs.length ? (
                <ul className="flex flex-col gap-2.5">
                    {legs.map((l, i) => (
                        <li key={i} className="min-w-0">
                            <LegRow g={l}>
                                <Timing g={l} games={games} date={date} />
                            </LegRow>
                        </li>
                    ))}
                </ul>
            ) : null}
        </li>
    );
}
