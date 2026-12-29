import { marketLabel, money } from '@/lib/bets/format';
import { entries, entryKey, isOpen, legsByGame, type Entry } from '@/lib/bets/order';
import type { GradedLeg, GradedSlip } from '@/lib/bets/types';
import { dateFormatter } from '@/lib/format/time';
import { fmtClock, fmtOdds } from '@/lib/matchup/format';
import { liveClock, type LiveMap } from '@/lib/matchup/lifecycle';
import { Dot, EntryRow, GameLine, TONE, isOn } from './legs';

/** Under a game's legs while one is open: how far the game is, or only its puck drop ("Tue 6:00 PM" on another day). */
function Timing({ legs, games, date }: { legs: GradedLeg[]; games: LiveMap; date: string }) {
    const open = legs.find(isOpen);
    if (!open) return null;
    const { leg, startsAt } = open;
    const game = leg.games.length === 1 ? games[leg.games[0].gameId] : undefined;
    const day = startsAt && !leg.games.some(x => x.date === date) ? `${dateFormatter('en-US', { weekday: 'short' }).format(new Date(startsAt))} ` : '';
    const text = isOn(game) ? liveClock(game) : open.status === 'pending' && startsAt ? `${day}${fmtClock(startsAt)}` : null;
    if (!text) return null;
    return (
        <span className="flex items-center gap-2 text-micro tabular-nums text-fg-3">
            {isOn(game) ? <GameLine game={game} className="flex-1" /> : null}
            <span className="ml-auto min-w-14 text-right">{text}</span>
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

/**
 * One slip: price, a dot per leg, the money, and its legs as they play out.
 * Opened from a player on a game card (`from`), it leaves out what the card
 * already shows: his own legs, which title it when he is on several slips, and
 * that game's clock.
 */
export function Slip({ slip, games, date, from }: { slip: GradedSlip; games: LiveMap; date: string; from?: { gameId: string; entry: Entry } }) {
    const order = legsByGame(slip.legs);
    const here = (l: GradedLeg) => l.leg.games.some(g => g.gameId === from?.gameId);
    const his = (l: GradedLeg) => here(l) && entryKey(l.leg) === from?.entry.key;
    const kind = slip.legs.length > 1 ? 'Parlay' : 'Single';
    return (
        <li className="flex break-inside-avoid flex-col gap-2.5 border-t border-dashed border-line pb-4 pt-3">
            <div className="flex flex-wrap items-center gap-x-2 text-caption tabular-nums">
                <h3 className="text-body font-bold text-fg-1">
                    {from && from.entry.slips.length > 1
                        ? slip.legs
                              .filter(his)
                              .map(l => marketLabel(l.leg))
                              .join(', ')
                        : kind}
                </h3>
                <span className="text-fg-3">{fmtOdds(slip.odds)}</span>
                {slip.legs.length > 1 ? (
                    <span className="flex items-center gap-1">
                        {order.flat().map((l, i) => (
                            <span key={i} className={isOpen(l) && !isOpen(slip) ? 'text-fg-3' : TONE[l.status]}>
                                <Dot small on={!isOpen(l)} status={l.status} last />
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
            <ul className="flex flex-col gap-2.5 empty:hidden">
                {order.flatMap(legs => {
                    const rows = entries(legs.filter(l => !his(l)).map(g => ({ g, slip, was: slip })));
                    return rows.map((e, i) => (
                        <li key={`${legs[0].leg.games[0]?.gameId} ${e.key}`} className="min-w-0">
                            <EntryRow entry={e} score={!here(legs[0])}>
                                {i === rows.length - 1 && !here(legs[0]) ? <Timing legs={legs} games={games} date={date} /> : null}
                            </EntryRow>
                        </li>
                    ));
                })}
            </ul>
        </li>
    );
}
