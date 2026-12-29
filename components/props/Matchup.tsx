import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import type { GoalieInfo, PropGame, PropPlayer } from './model';

/** Both teams of tonight's game, each fact under its own crest: pony xG, rest, and the goalie he shoots on. */
export function Matchup({ p, game }: { p: PropPlayer; game: PropGame }) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-2">
            <Team tri={game.away} xg={game.away_xg} rest={game.rest?.away} goalie={game.away === p.team ? undefined : (game.goalies?.away ?? null)} />
            <div className="flex h-11 flex-col items-center justify-center text-micro text-fg-3">
                <span aria-label="at">@</span>
                {game.total ? <span title="Game total">O/U {game.total}</span> : null}
            </div>
            <Team tri={game.home} xg={game.home_xg} rest={game.rest?.home} goalie={game.home === p.team ? undefined : (game.goalies?.home ?? null)} />
        </div>
    );
}

/** `goalie`: undefined = his own team's (not shown), null = not posted. */
function Team({ tri, xg, rest, goalie }: { tri: string; xg: number | null; rest: number | null | undefined; goalie: GoalieInfo | null | undefined }) {
    return (
        <div className="flex min-w-0 flex-col items-center text-center text-micro">
            <TeamLogo tri={tri} label={tri} size={44} />
            <p className="mt-1 flex items-baseline gap-2 whitespace-nowrap">
                {xg != null ? (
                    <span className="text-model" title="Projected goals">
                        <b className="text-body-sm font-bold">{xg.toFixed(2)}</b> xG
                    </span>
                ) : null}
                {rest === 1 ? <span className="font-bold text-warn">B2B</span> : rest != null ? <span className="uppercase text-fg-3">{rest - 1}d off</span> : null}
            </p>
            {goalie === undefined ? null : goalie ? (
                <>
                    <p className="mt-1 max-w-full truncate text-caption text-fg-1">{goalie.name}</p>
                    <p className="flex items-baseline gap-2 whitespace-nowrap">
                        {goalie.status ? <span className={cn('uppercase', goalie.status === 'Confirmed' ? 'text-goalie' : 'text-fg-3')}>{goalie.status}</span> : null}
                        {goalie.gsax != null ? (
                            <span className="text-model" title="pony xG goals saved above expected per game: over zero is a tougher night">
                                {goalie.gsax > 0 ? '+' : goalie.gsax < 0 ? '−' : ''}
                                {Math.abs(goalie.gsax).toFixed(2)} GSAx
                            </span>
                        ) : null}
                    </p>
                </>
            ) : (
                <p className="mt-1 text-caption text-fg-3">Goalie not posted</p>
            )}
        </div>
    );
}
