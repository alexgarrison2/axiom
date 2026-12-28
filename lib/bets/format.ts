import type { GradedLeg, Leg, PlayerStat } from './types';

const STAT: Record<PlayerStat, string> = { assists: 'AST', goals: 'G', points: 'PTS', shots: 'SOG', hits: 'HIT', blocks: 'BLK', saves: 'SV' };

const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));

/** Smallest count that wins an over: 0.5 → 1, 3 → 4. */
export const overTarget = (line: number) => Math.floor(line) + 1;

/** "1+ AST", "U 2.5 SOG", "ML", "−1.5", "O 6.5". */
export function marketLabel(leg: Leg): string {
    if (leg.kind === 'moneyline') return 'ML';
    if (leg.kind === 'spread') return signed(leg.line);
    if (leg.kind === 'total') return `${leg.side === 'over' ? 'O' : 'U'} ${leg.line}`;
    const what = STAT[leg.stat];
    if (leg.side === 'under') return `U ${leg.line} ${what}`;
    return Number.isInteger(leg.line) ? `O ${leg.line} ${what}` : `${overTarget(leg.line)}+ ${what}`;
}

/** Who the leg is on: the player, the team, or the game for a total. */
export function legName(leg: Leg): string {
    if (leg.kind === 'player') return leg.name;
    return leg.kind === 'total' ? `${leg.away} @ ${leg.home}` : leg.tri;
}

/** "0/1" toward an over, the count for an under, the goal margin for a team bet; null before puck drop. */
export function progress({ leg, value }: GradedLeg): string | null {
    if (value == null) return null;
    if (leg.kind === 'moneyline' || leg.kind === 'spread') return value === 0 ? 'Tied' : signed(value);
    return leg.side === 'over' ? `${value}/${overTarget(leg.line)}` : String(value);
}

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
