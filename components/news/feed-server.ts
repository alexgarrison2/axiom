import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { TEAM_NAMES } from '@/components/ui/team-color';
import { readPublicJson } from '@/components/views/read-data';
import { slateDate } from '@/lib/matchup/format';
import { SEASON_ID } from '@/lib/season';
import { toFeedGroups } from './feed';
import type { GameRef, RawNewsItem } from './model';
import type { FeedGroup } from './NewsFeed';

interface ScheduleGame {
    start_utc?: string;
    home_abbrev?: string;
    away_abbrev?: string;
    state?: string;
}

/** The pipeline's season schedule, read once per render ([] if missing: every item stays eligible). */
function seasonSchedule(): ScheduleGame[] {
    try {
        const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'pipeline', 'data', `nhl_schedule_${SEASON_ID}.json`), 'utf8')) as {
            games?: Record<string, ScheduleGame>;
        };
        return Object.values(raw.games ?? {});
    } catch {
        return [];
    }
}

/** When each team's latest finished game (before `beforeUtc`) ended. */
function prevGameEnds(schedule: ScheduleGame[], beforeUtc: string | null): Record<string, string> {
    const out: Record<string, string> = {};
    const cutoff = beforeUtc ? Date.parse(beforeUtc) : Date.now();
    for (const g of schedule) {
        const start = g.start_utc ? Date.parse(g.start_utc) : NaN;
        if (!Number.isFinite(start) || start >= cutoff) continue;
        // Final per the schedule, or started 4h+ ago (the schedule file can lag a refresh).
        if (g.state !== 'FINAL' && g.state !== 'OFF' && start + 4 * 3600 * 1000 > Date.now()) continue;
        // A game is final about 2.5 hours after puck drop.
        const end = new Date(start + 2.5 * 3600 * 1000).toISOString();
        for (const t of [g.home_abbrev, g.away_abbrev]) if (t && (!out[t] || out[t] < end)) out[t] = end;
    }
    return out;
}

interface UpcomingGame {
    id?: number;
    gameDate?: string;
    startTimeUTC?: string;
    homeTeamAbbrev?: string;
    awayTeamAbbrev?: string;
    gameState?: string;
}

/** Tonight's games, or the next slate if nothing is scheduled today. */
function slate(upcoming: unknown, today: string): { games: GameRef[]; day: string | null } {
    const list = (Array.isArray(upcoming) ? upcoming : []) as UpcomingGame[];
    const days = [...new Set(list.map(g => g.gameDate).filter((d): d is string => !!d && d >= today))].sort();
    const day = days[0] ?? null;
    const games = list
        .filter(g => g.gameDate === day && g.homeTeamAbbrev && g.awayTeamAbbrev)
        .map(g => ({ id: g.id ?? `${g.awayTeamAbbrev}-${g.homeTeamAbbrev}`, home: g.homeTeamAbbrev!, away: g.awayTeamAbbrev!, startUtc: g.startTimeUTC ?? null }));
    return { games, day };
}

/** Every news card of the last 30 days under the current slate's matchups, for /news and its full list (/news/feed). */
export function loadNewsFeed(): { groups: FeedGroup[]; day: string | null; today: string } {
    const news = (readPublicJson('player_news.json') ?? {}) as Record<string, RawNewsItem[]>;
    // The current slate (Eastern, rolling over at 3:00 am ET, as on home).
    const today = slateDate();
    const { games, day } = slate(readPublicJson('upcoming_games.json'), today);
    const names = Object.fromEntries(Object.entries(TEAM_NAMES).map(([t, v]) => [t, v?.short ?? t]));
    const schedule = seasonSchedule();
    const withPrev = games.map(g => {
        const ends = prevGameEnds(schedule, g.startUtc);
        return { ...g, names, prevEndUtc: { [g.home]: ends[g.home] ?? null, [g.away]: ends[g.away] ?? null } };
    });
    // Starter/lineup notes about games that have since gone final are dropped.
    return { groups: toFeedGroups(news, withPrev, prevGameEnds(schedule, null)), day, today };
}
