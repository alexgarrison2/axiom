import { otLengthOf, periodLength, readClock } from '@/lib/game/clock';
import { PLAY_STATS, type Leg, type Per, type Stat, type Who } from './types';

type Line = { playerId: number; toi?: string } & Record<string, unknown>;
type TeamLines = Partial<Record<'forwards' | 'defense' | 'goalies', Line[]>>;
interface Team {
    id?: number;
    abbrev?: string;
    score?: number;
}

/** The parts of the NHL gamecenter boxscore the grading reads. */
export interface Boxscore {
    id?: number;
    gameState?: string;
    startTimeUTC?: string;
    periodDescriptor?: { number?: number; periodType?: string };
    clock?: { timeRemaining?: string; inIntermission?: boolean };
    gameOutcome?: { lastPeriodType?: string };
    awayTeam?: Team;
    homeTeam?: Team;
    playerByGameStats?: Partial<Record<'awayTeam' | 'homeTeam', TeamLines>>;
}

export interface Play {
    typeDescKey?: string;
    timeInPeriod?: string;
    situationCode?: string;
    periodDescriptor?: { number?: number; periodType?: string };
    details?: Record<string, unknown>;
}

export interface GameFeed {
    box: Boxscore;
    /** Play-by-play, fetched only when a leg needs it (needsPlays). */
    plays?: Play[];
}

export const isFinal = (b: Boxscore) => b.gameState === 'FINAL' || b.gameState === 'OFF';
export const isLive = (b: Boxscore) => b.gameState === 'LIVE' || b.gameState === 'CRIT';

const BOX_FIELD: Partial<Record<Stat, string>> = {
    goals: 'goals',
    assists: 'assists',
    points: 'points',
    shots: 'sog',
    hits: 'hits',
    blocks: 'blockedShots',
    saves: 'saves',
    goalsAgainst: 'goalsAgainst',
    giveaways: 'giveaways',
    takeaways: 'takeaways',
    pim: 'pim',
    plusMinus: 'plusMinus',
};

const seconds = (t?: string) => {
    const [m, s] = (t ?? '').split(':').map(Number);
    return Number.isFinite(m) && Number.isFinite(s) ? m * 60 + s : 0;
};

/** Does this leg need the play-by-play? Whole-game counts come from the official boxscore. */
export function needsPlays(leg: Leg): boolean {
    if (leg.kind === 'any') return leg.legs.some(needsPlays);
    if (leg.kind === 'manual') return false;
    if (leg.kind === 'event') return leg.event === 'emptyNetGoal' || leg.event === 'fight';
    if (leg.kind !== 'count') return true;
    const bench = leg.stats.includes('pim') && leg.of.some(w => !w.playerId);
    return (leg.per ?? 'game') !== 'game' || leg.until != null || bench || leg.stats.some(s => (PLAY_STATS as readonly string[]).includes(s));
}

/** Everyone a play credits with a stat, and how much. `strength` is a goal's man advantage. */
function credits(p: Play, stat: Stat, strength: number): { player?: number; owner: boolean; n: number }[] {
    const d = p.details ?? {};
    const id = (k: string) => (typeof d[k] === 'number' ? (d[k] as number) : undefined);
    const one = (player: number | undefined, owner = true, n = 1) => [{ player, owner, n }];
    switch (p.typeDescKey) {
        case 'goal': {
            const scorer = one(id('scoringPlayerId'));
            const assists = [id('assist1PlayerId'), id('assist2PlayerId')].filter(a => a !== undefined).flatMap(a => one(a));
            if (stat === 'goals' || stat === 'shots' || stat === 'attempts') return scorer;
            if (stat === 'assists') return assists;
            if (stat === 'points') return [...scorer, ...assists];
            if (stat === 'goalsAgainst') return one(id('goalieInNetId'), false);
            if (stat === 'ppGoals') return strength > 0 ? scorer : [];
            if (stat === 'ppPoints') return strength > 0 ? [...scorer, ...assists] : [];
            if (stat === 'shGoals') return strength < 0 ? scorer : [];
            return [];
        }
        case 'shot-on-goal':
            if (stat === 'shots' || stat === 'attempts') return one(id('shootingPlayerId'));
            return stat === 'saves' ? one(id('goalieInNetId'), false) : [];
        case 'missed-shot':
            return stat === 'attempts' ? one(id('shootingPlayerId')) : [];
        case 'blocked-shot':
            if (stat === 'attempts') return one(id('shootingPlayerId'));
            // The play belongs to the shooting team; a teammate in the way is not a block.
            return stat === 'blocks' && d.reason !== 'teammate-blocked' ? one(id('blockingPlayerId'), false) : [];
        case 'hit':
            return stat === 'hits' ? one(id('hittingPlayerId')) : [];
        case 'giveaway':
            return stat === 'giveaways' ? one(id('playerId')) : [];
        case 'takeaway':
            return stat === 'takeaways' ? one(id('playerId')) : [];
        case 'faceoff':
            return stat === 'faceoffs' ? one(id('winningPlayerId')) : [];
        case 'penalty':
            if (stat === 'penalties') return one(id('committedByPlayerId'));
            return stat === 'pim' ? one(id('committedByPlayerId'), true, id('duration') ?? 0) : [];
        default:
            return [];
    }
}

/** Skaters the scoring team had over the other, not counting an extra attacker for a pulled goalie: above 0 is a power play. */
function advantage(code: string | undefined, awayScored: boolean): number {
    const [ag, as, hs, hg] = (code ?? '').split('').map(Number);
    if (![ag, as, hs, hg].every(Number.isFinite) || as + hs <= 1) return 0; // a penalty shot is one on none
    const away = as - (ag ? 0 : 1);
    const home = hs - (hg ? 0 : 1);
    return awayScored ? away - home : home - away;
}

/** One game as the grading asks about it. */
export class Facts {
    readonly started: boolean;
    readonly final: boolean;
    private readonly plays: Play[];

    constructor(readonly feed: GameFeed) {
        this.final = isFinal(feed.box);
        this.started = this.final || isLive(feed.box);
        // Shootout attempts are nobody's stats; the winner's extra goal is only in the final score.
        this.plays = (feed.plays ?? []).filter(p => p.periodDescriptor?.periodType !== 'SO');
    }

    get period(): number {
        return this.feed.box.periodDescriptor?.number ?? 0;
    }

    get shootout(): boolean {
        return [this.feed.box.periodDescriptor?.periodType, this.feed.box.gameOutcome?.lastPeriodType].includes('SO');
    }

    /** Has this part of the game begun, and is it over? */
    window(per: Per = 'game', until?: number): { begun: boolean; over: boolean } {
        if (!this.started) return { begun: false, over: false };
        if (this.final) return { begun: true, over: true };
        if (per === 'game') return { begun: true, over: false };
        const { box } = this.feed;
        const length = periodLength(this.period, otLengthOf(box.id ?? ''));
        // The feed can move on to the next period before it says there is a break: readClock sees through that.
        const c = readClock(this.period, box.clock?.timeRemaining, !!box.clock?.inIntermission, length);
        const done = c.intermission || c.seconds === 0 ? c.period : c.period - 1;
        if (per === 'regulation') return { begun: true, over: done >= 3 };
        if (per === 'ot') return { begun: c.period >= 4, over: this.shootout };
        const n = Number(per[1]);
        const early = until != null && c.period === n && c.seconds != null && length - c.seconds >= until * 60;
        return { begun: c.period >= n, over: done >= n || early };
    }

    private inWindow(p: Play, per: Per, until?: number): boolean {
        const n = p.periodDescriptor?.number ?? 0;
        const ok = per === 'game' || (per === 'regulation' ? n <= 3 : per === 'ot' ? n >= 4 : n === Number(per[1]));
        return ok && (until == null || seconds(p.timeInPeriod) < until * 60);
    }

    private lines(tri?: string): Line[] {
        const { box } = this.feed;
        return (['awayTeam', 'homeTeam'] as const)
            .filter(s => !tri || box[s]?.abbrev === tri)
            .flatMap(s => Object.values(box.playerByGameStats?.[s] ?? {}).flat());
    }

    /** The feed can go live before its player table is up. */
    get hasPlayers(): boolean {
        return this.lines().length > 0;
    }

    /** Scratched, or dressed and never on the ice. The table may still be filling at puck drop, so a missing name counts from the 2nd period on. */
    didNotPlay(who: Who): boolean {
        if (!who.playerId || !this.hasPlayers || !(this.final || (this.started && this.period > 1))) return false;
        const line = this.lines().find(l => l.playerId === who.playerId);
        return !line || (this.final && line.toi === '00:00');
    }

    private team(p: Play, owner: boolean): string | undefined {
        const { awayTeam: a, homeTeam: h } = this.feed.box;
        return (p.details?.eventOwnerTeamId === a?.id) === owner ? a?.abbrev : h?.abbrev;
    }

    count(who: Who, stat: Stat, per: Per = 'game', until?: number): number {
        const { box } = this.feed;
        const field = BOX_FIELD[stat];
        if (per === 'game' && until == null) {
            if (!who.playerId && stat === 'goals') return (box.awayTeam?.abbrev === who.tri ? box.awayTeam : box.homeTeam)?.score ?? 0;
            const lines = who.playerId ? this.lines().filter(l => l.playerId === who.playerId) : this.lines(who.tri);
            if (stat === 'toi') return lines.reduce((t, l) => t + seconds(l.toi), 0) / 60;
            // Bench minors belong to no player, so a team's penalty minutes come from the plays.
            if (field && (who.playerId || stat !== 'pim')) return lines.reduce((t, l) => t + (Number(l[field]) || 0), 0);
        }
        let total = 0;
        for (const p of this.plays) {
            if (!this.inWindow(p, per, until)) continue;
            const strength = advantage(p.situationCode, this.team(p, true) === box.awayTeam?.abbrev);
            for (const c of credits(p, stat, strength)) if (who.playerId ? c.player === who.playerId : this.team(p, c.owner) === who.tri) total += c.n;
        }
        return total;
    }

    get fight(): boolean {
        return this.plays.some(p => p.typeDescKey === 'penalty' && p.details?.descKey === 'fighting');
    }

    /** Goals in order, without the shootout. */
    goals(per: Per = 'game'): { tri?: string; scorer: unknown; emptyNet: boolean }[] {
        return this.plays
            .filter(p => p.typeDescKey === 'goal' && this.inWindow(p, per))
            .map(p => ({ tri: this.team(p, true), scorer: p.details?.scoringPlayerId, emptyNet: p.details?.goalieInNetId == null }));
    }
}
