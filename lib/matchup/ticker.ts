/**
 * The live goal strip's list: the night's goals, newest first, and what changed
 * since the last look.
 */
import type { LiveGoal, LiveMap, Slated } from './lifecycle';

export interface TickerTeam {
    tri: string;
    /** "Hurricanes" */
    name: string;
    /** The crest worn that night. */
    logoUrl: string;
}

export interface TickerGame extends Slated {
    away: TickerTeam;
    home: TickerTeam;
}

export interface TickerGoal extends LiveGoal {
    /** Game and score: a goal keeps it when its time, scorer or assists are corrected. */
    id: string;
    game: TickerGame;
    /** Just in, just corrected, or taken back. */
    mark?: 'new' | 'fixed' | 'gone';
}

/** A goal whose time moved by more than this is another one at the same score: the first did not count. */
const SAME_GOAL_SEC = 60;

/** Every goal, newest first by about when each was scored: the order the strip opens in. */
export function openTicker(games: TickerGame[], live: LiveMap): TickerGoal[] {
    return games
        .flatMap(game => (live[game.id]?.goals ?? []).map(g => ({ ...g, id: `${game.id}:${g.away}-${g.home}`, game })))
        .sort((a, b) => b.at - a.at || b.sec - a.sec);
}

const text = (g: LiveGoal) => [g.when, g.who, ...g.assists, ...g.tags].join();

/**
 * After an update: new goals go in front, corrections are made in place, and a
 * goal that is off the scoreboard is marked rather than dropped. The rest keep
 * their order.
 */
export function updateTicker(prev: TickerGoal[], games: TickerGame[], live: LiveMap): TickerGoal[] {
    const now = new Map(openTicker(games, live).map(g => [g.id, g]));
    const kept = prev.flatMap((was): TickerGoal[] => {
        const game = live[was.game.id];
        if (!game || !games.some(g => g.id === was.game.id)) return [];
        const is = now.get(was.id);
        if (!is) {
            // The feed can drop its goal list for a moment: a goal is gone when the score is without it too.
            const score = game[was.side].score;
            return [score != null && score < was[was.side] ? { ...was, mark: 'gone' } : was];
        }
        if (Math.abs(is.sec - was.sec) > SAME_GOAL_SEC || is.side !== was.side) return [];
        now.delete(was.id);
        const back = was.mark === 'gone';
        return [{ ...is, at: was.at, mark: text(is) !== text(was) ? 'fixed' : back ? undefined : was.mark }];
    });
    return [...[...now.values()].map((g): TickerGoal => ({ ...g, mark: 'new' })), ...kept];
}

/** Once the marks have been seen: they come off, and goals taken back leave, unless that would leave nothing to show. */
export function settleTicker(list: TickerGoal[]): TickerGoal[] {
    if (!list.some(g => g.mark)) return list;
    const stay = list.filter(g => g.mark !== 'gone');
    return stay.length ? stay.map(g => (g.mark ? { ...g, mark: undefined } : g)) : list;
}

const WORDS: Record<string, string> = { PP: 'power play', SH: 'short-handed', EN: 'empty net', PS: 'penalty shot' };

/** A goal in words, for screen readers. */
export function sayGoal(g: TickerGoal): string {
    const them = g.side === 'away' ? 'home' : 'away';
    const score = `${g.game[g.side].name} ${g[g.side]}, ${g.game[them].name} ${g[them]}`;
    const when = g.when === 'SO' ? 'shootout' : g.when.replace(/^P/, 'period ').replace('OT', ' overtime').trim();
    const how = [g.who, ...g.tags.map(t => WORDS[t])].filter(Boolean).join(', ');
    const helped = g.assists.length ? ` Assists: ${g.assists.join(', ')}.` : '';
    return `${g.mark === 'gone' ? 'No goal, taken back' : 'Goal'}, ${g.game[g.side].name}: ${how}, ${when}. ${score}.${helped}`;
}
