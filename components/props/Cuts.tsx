import * as React from 'react';
import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';
import { cutGames, sameCuts, toggleCut, tonightCuts, type Cut, type Game, type PropGame, type PropPlayer } from './model';

/** Marks a heading whose numbers follow the cuts in force. */
export const CutMark = () => (
    <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-brand" role="img" aria-label="only the games picked">
        <path d="M.5 1h9L6 5.2V9L4 8V5.2z" fill="currentColor" />
    </svg>
);

const NAMES = { home: 'Home', road: 'Road', day: 'Day', night: 'Night', div: 'Division', nondiv: 'Non-div', b2b: 'B2B' };
/** The name of a cut that reads the same for every skater. */
export const cutName = (c: Cut): string => NAMES[c as keyof typeof NAMES];

/** A cut's name; the opponent's comes with its crest. */
export const cutLabel = (c: Cut, p: PropPlayer, seasons: { cur: string; prev: string }): React.ReactNode =>
    c === 'vs' ? (
        <span className="flex items-center gap-1">
            vs <TeamLogo tri={p.opp ?? ''} size={18} /> {p.opp}
        </span>
    ) : (
        { ...NAMES, cur: seasons.cur, prev: seasons.prev }[c]
    );

/** What "Division" and the rest stand for, on the button's tooltip. */
const MEANS: Partial<Record<Cut, string>> = {
    home: 'At home',
    road: 'On the road',
    day: 'Started before 5 PM at the rink',
    night: 'Started at 5 PM or later at the rink',
    div: 'Against teams in his own division',
    nondiv: 'Against teams outside his division',
    b2b: 'His team had played the night before',
};

export interface CutsProps {
    p: PropPlayer;
    /** His game tonight. */
    game: PropGame | null | undefined;
    /** Every game of his; null until they are in. */
    games: Game[] | null;
    cuts: Cut[];
    onCuts: (cuts: Cut[]) => void;
    seasons: { cur: string; prev: string };
}

/**
 * Picks the games the chart and the hit rates are read from. Joined buttons replace one another
 * (Home or Road); separate ones stack (Home, at night, outside the division). What is true of tonight's
 * game is outlined, as is "Like tonight", which picks just those; cyan is what is picked.
 */
export function Cuts({ p, game, games, cuts, onCuts, seasons }: CutsProps) {
    const tonight = game ? tonightCuts(p, game) : null;
    const isTonight = !!tonight && sameCuts(cuts, tonight);
    const groups: Cut[][] = [['home', 'road'], ['day', 'night'], p.opp ? ['div', 'nondiv', 'vs'] : ['div', 'nondiv'], ['b2b'], ['cur', 'prev']];
    // On a phone the buttons run off the side: one pressed elsewhere (a hit rate) comes into view. "Like tonight" says it all by itself.
    const strip = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        const el = strip.current;
        const on = [...(el?.querySelectorAll<HTMLElement>('[aria-pressed=true]') ?? [])].pop();
        if (!el || !on || isTonight) return;
        const past = on.getBoundingClientRect().right - el.getBoundingClientRect().right + 16;
        const short = on.getBoundingClientRect().left - el.getBoundingClientRect().left - 16;
        if (past > 0 || short < 0) el.scrollBy({ left: past > 0 ? past : short });
    }, [cuts, isTonight]);
    const count = (c: Cut[]) => (games ? cutGames(games, c, p.opp).length : 0);
    const button = (key: string, label: React.ReactNode, on: boolean, next: Cut[], title = '', now = false) => {
        const n = count(on ? cuts : next);
        return (
            <button
                key={key}
                type="button"
                aria-pressed={on}
                disabled={!n}
                title={`${title}${title && ': '}${n.toLocaleString('en-US')} ${n === 1 ? 'game' : 'games'}`}
                onClick={() => onCuts(next)}
                className={cn(
                    'inline-flex min-h-7 items-center whitespace-nowrap rounded-full px-2.5 text-micro font-medium uppercase tracking-chip transition-colors focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:text-fg-disabled coarse:min-h-[38px] coarse:px-3',
                    on ? 'bg-surface-3 text-brand' : now ? 'text-fg-1' : 'text-fg-3 enabled:hover:text-fg-1',
                    now && 'ring-1 ring-inset ring-fg-3/70',
                )}
            >
                {label}
            </button>
        );
    };
    const pill = 'flex shrink-0 gap-0.5 rounded-full border border-line bg-well p-[3px]';
    return (
        <div ref={strip} role="group" aria-label="Games shown" className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide cq-lg:-mx-5 cq-lg:px-5 cq-4xl:mr-0 cq-4xl:pr-0">
            <div className={pill}>
                {button('all', 'All', !cuts.length, [])}
                {tonight ? button('tonight', 'Like tonight', isTonight, isTonight ? [] : tonight, 'Home or road, time of day, division and rest as tonight', true) : null}
            </div>
            {groups.map(group => (
                <div key={group[0]} className={pill}>
                    {group.map(c => {
                        const now = !!tonight?.includes(c);
                        return button(c, cutLabel(c, p, seasons), cuts.includes(c), toggleCut(cuts, c), now ? `${MEANS[c]}, as tonight` : MEANS[c], now);
                    })}
                </div>
            ))}
        </div>
    );
}
