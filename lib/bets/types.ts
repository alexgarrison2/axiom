/** The owner's tracked bets: one slip holds one or more legs. */
import type { LiveMap } from '@/lib/matchup/lifecycle';

export const BOX_STATS = ['goals', 'assists', 'points', 'shots', 'hits', 'blocks', 'saves', 'goalsAgainst', 'giveaways', 'takeaways', 'pim', 'plusMinus', 'toi'] as const;
export const PLAY_STATS = ['ppGoals', 'ppPoints', 'shGoals', 'attempts', 'faceoffs', 'penalties'] as const;
/** toi is in minutes; attempts are shots on goal, missed and blocked; faceoffs are the ones won. */
export type Stat = (typeof BOX_STATS)[number] | (typeof PLAY_STATS)[number];

/** Part of the game a leg counts. A regulation bet ignores overtime; "ot" ignores the shootout. */
export const PERIODS = ['game', 'regulation', 'p1', 'p2', 'p3', 'ot'] as const;
export type Per = (typeof PERIODS)[number];

export const EVENTS = ['overtime', 'shootout', 'emptyNetGoal', 'fight'] as const;
export type GameEvent = (typeof EVENTS)[number];

export interface GameRef {
    gameId: string;
    /** NHL slate date (Eastern), YYYY-MM-DD. */
    date: string;
    away: string;
    home: string;
}

/** A player, or a whole team when there is no playerId. */
export interface Who {
    gameId: string;
    tri: string;
    playerId?: number;
    name?: string;
}

export type Side = 'over' | 'under' | 'exactly' | 'odd' | 'even';
export type Result = 'won' | 'lost' | 'push' | 'void';

interface LegBase {
    /** The games it depends on; empty for a bet on something else. */
    games: GameRef[];
    /** American price of this leg; a special or a props builder has none. */
    odds?: number;
    /** Replaces the generated market text ("Match penalty"). */
    label?: string;
    /** Settled by hand, over whatever the grading says. */
    result?: Result;
}

/**
 * count covers most of the board: add up stats over `of`, take away `minus`, and
 * hold the answer to a line. A 1+ prop is over 0.5; a combo has several players
 * or stats; a moneyline is the team's goals minus the other's, over 0 (over 0.5
 * when a tie loses); a -1.5 puck line is the same over 1.5.
 */
export type Leg = LegBase &
    (
        | { kind: 'count'; of: Who[]; minus?: Who[]; stats: Stat[]; side: Side; line: number; per?: Per; /** Only the first N minutes of the period. */ until?: number }
        /** Who scores the nth (or last) goal of the game, or of one team (`within`); null: nobody does. */
        | { kind: 'goal'; nth: number | 'last'; who: Who | null; within?: string; per?: Per }
        /** First team to a number of goals; null: neither gets there. */
        | { kind: 'race'; who: Who | null; to: number; per?: Per }
        | { kind: 'event'; event: GameEvent; yes: boolean }
        /** Wins when any one of these does. */
        | { kind: 'any'; legs: Leg[] }
        /** Anything the NHL feeds cannot settle: futures, other sports. Waits for `result`. */
        | { kind: 'manual'; text: string; date: string }
    );

export interface Slip {
    /** The book's ticket number. */
    id: string;
    placedAt: string;
    stake: number;
    /** American price of the whole slip. */
    odds: number;
    /** Profit when every leg wins. */
    toWin: number;
    /** A special priced as one bet: a leg with no action refunds all of it. */
    allAction?: boolean;
    legs: Leg[];
}

/** void: a player never played, so the book drops the leg. */
export type Status = 'pending' | 'live' | Result;

export interface GradedLeg {
    leg: Leg;
    status: Status;
    /** What the leg counts so far; null when it counts nothing or has not started. */
    value: number | null;
    /** The other side's count, for a leg that holds one against another (the other team's goals): `value` is how far ahead its own side is. */
    against?: number;
    /** First puck drop among its games (UTC). */
    startsAt: string | null;
}

export interface GradedSlip {
    id: string;
    stake: number;
    odds: number;
    /** Null once a leg is dropped from a slip whose legs have no prices of their own. */
    toWin: number | null;
    status: Status;
    legs: GradedLeg[];
}

/** GET /api/bets?date= */
export interface BetsPayload {
    /** The likeliest to cash first. */
    slips: GradedSlip[];
    /** Clock and score by game id, from the same feed the legs are graded on. */
    games: LiveMap;
    /** Seconds until the next poll is worth making. */
    poll: number;
}
