import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import type { GoalieInfo, PropGame } from './model';

/** Tonight's game on one line: each team's crest with its pony xG and rest beside it. */
export function Matchup({ game }: { game: PropGame }) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 text-micro">
            <Team tri={game.away} xg={game.away_xg} rest={game.rest?.away} />
            <div className="text-center text-fg-3">
                <p aria-label="at">@</p>
                {game.total ? <p title="Game total">O/U {game.total}</p> : null}
            </div>
            <Team home tri={game.home} xg={game.home_xg} rest={game.rest?.home} />
        </div>
    );
}

function Team({ tri, xg, rest, home }: { tri: string; xg: number | null; rest: number | null | undefined; home?: boolean }) {
    return (
        <div className={cn('flex min-w-0 items-center gap-2.5 whitespace-nowrap', home && 'flex-row-reverse text-right')}>
            <TeamLogo tri={tri} label={tri} size={60} />
            <div>
                {xg != null ? (
                    <p className="text-model" title="Projected goals">
                        <b className="text-body-sm font-bold">{xg.toFixed(2)}</b> xG
                    </p>
                ) : null}
                {rest === 1 ? <p className="font-bold text-warn">B2B</p> : rest != null ? <p className="uppercase text-fg-3">{rest - 1}d off</p> : null}
            </div>
        </div>
    );
}

/** The goalie he shoots on: his team's crest, his name, how sure the start is and his pony xG rating. */
export function GoalieHead({ tri, g }: { tri: string; g: GoalieInfo }) {
    return (
        <>
            <TeamLogo tri={tri} label={tri} size={36} />
            <span className="min-w-0">
                <span className="block text-fg-1">{g.name}</span>
                <span className="flex items-baseline gap-2 whitespace-nowrap tracking-normal">
                    {g.status ? <span className={g.status === 'Confirmed' ? 'text-goalie' : 'text-fg-3'}>{g.status}</span> : null}
                    {g.gsax != null ? (
                        <span className={cn('normal-case', g.gsax > 0 ? 'text-pos' : g.gsax < 0 ? 'text-neg' : 'text-fg-2')} title="pony xG goals saved above expected per game: over zero is a tougher night">
                            {g.gsax > 0 ? '+' : g.gsax < 0 ? '−' : ''}
                            {Math.abs(g.gsax).toFixed(2)} GSAx
                        </span>
                    ) : null}
                </span>
            </span>
        </>
    );
}
