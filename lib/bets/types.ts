/** The owner's tracked bets: one slip holds one or more legs, each on one NHL game. */

export type PlayerStat = 'assists' | 'goals' | 'points' | 'shots' | 'hits' | 'blocks' | 'saves';

interface LegBase {
    gameId: string;
    /** NHL slate date (Eastern), YYYY-MM-DD. */
    date: string;
    away: string;
    home: string;
    /** American price of this leg. */
    odds: number;
}

/** "1+ assists" is stored as over 0.5. */
export type Leg = LegBase &
    (
        | { kind: 'player'; playerId: number; name: string; tri: string; stat: PlayerStat; side: 'over' | 'under'; line: number }
        | { kind: 'moneyline'; tri: string }
        | { kind: 'spread'; tri: string; line: number }
        | { kind: 'total'; side: 'over' | 'under'; line: number }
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
    legs: Leg[];
}

/** void: the player never played, so the book drops the leg. */
export type Status = 'pending' | 'live' | 'won' | 'lost' | 'push' | 'void';

export interface GradedLeg {
    leg: Leg;
    status: Status;
    /** What the leg counts so far (assists, goals in the game, goal margin); null before puck drop. */
    value: number | null;
}

export interface GradedSlip {
    id: string;
    stake: number;
    odds: number;
    toWin: number;
    status: Status;
    legs: GradedLeg[];
}

/** GET /api/bets?date= */
export interface BetsPayload {
    slips: GradedSlip[];
    /** Seconds until the next poll is worth making. */
    poll: number;
}
