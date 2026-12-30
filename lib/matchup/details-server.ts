import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { json, parseRecent, str, type RawRow } from './parse';
import { buildIndex, leagueContext, lineupView, type DfoLineup } from './lineup-impact';
import { parseRatings } from '../players/ratings';
import { disambiguate, gsaxWindow, isCoinFlip, shortDate } from './format';
import type { GoalieView, InjuryView, MatchupDetails, MatchupDetailsPayload, Meeting, PickSummaries, SideDetails } from '../../types/prediction';
import type { GoalieStart } from '../goalie-start';
import { SEASON_ID, SEASON_START_DATE } from '../season';
import { byImpact, injuryImpactScorer, type InjuryImpact } from '../injury-impact';
import { loadPonySeason } from '../pony/data';
import { TEAM_CODES, TEAM_NAMES } from '../../components/ui/team-color';
import { loadSeasonGames } from '../../utils/team-stats/server';
import { finalScore, goalieStartsGsax } from '../../utils/team-stats/game-row';
import { prevSeasonId } from '../../utils/team-stats/season';
import type { GameRow } from '../../utils/team-stats/types';
import { boxOf, resultOf } from './form';

/*
 * Server loader for /api/matchup-details: lineups with player ratings (NET),
 * goalie tandems, injuries, recent games and news for every game on the
 * slate. Kept out of utils/data.ts so the home function never traces
 * player_ratings.json or team_lineups.json. Literal paths only.
 */
const READ = {
    predictions: () => fs.readFileSync(path.join(process.cwd(), 'data', 'predictions_detailed.csv'), 'utf8'),
    teamGoalies: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'team_goalies.json'), 'utf8'),
    goalieLines: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'goalie_season_lines.json'), 'utf8'),
    goalieRatings: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'goalie_ratings.json'), 'utf8'),
    injuries: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'injuries.json'), 'utf8'),
    ratings: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'player_ratings.json'), 'utf8'),
    lineups: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'team_lineups.json'), 'utf8'),
    history: () => fs.readFileSync(path.join(process.cwd(), 'data', 'prediction_history.json'), 'utf8'),
    report: () => fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'model_report.json'), 'utf8'),
} as const;

function readJson<T>(k: keyof typeof READ): T | null {
    try {
        return JSON.parse(READ[k]()) as T;
    } catch {
        return null;
    }
}

interface GoalieLine {
    w: number;
    l: number;
    ot: number;
    svpct: number;
    gaa: number;
    gp: number;
}

interface Injury {
    playerId?: number | null;
    name: string;
    team: string;
    position?: string;
    status?: string;
    type?: string | null;
    returnDate?: string | null;
}

function typeShort(t: string | null | undefined): string | null {
    if (!t || /undisclosed|not specified/i.test(t)) return null;
    if (/lower body/i.test(t)) return 'LB';
    if (/upper body/i.test(t)) return 'UB';
    return t.length > 12 ? t.slice(0, 12) : t;
}

const OUT_STATUSES = /injured reserve|long.?term|\bout\b|suspen|day-to-day/i;

function statusShort(s: string): string {
    if (/long.?term/i.test(s)) return 'LTIR';
    if (/injured reserve/i.test(s)) return 'IR';
    if (/day-to-day/i.test(s)) return 'DTD';
    if (/suspen/i.test(s)) return 'SUSP';
    return 'OUT';
}

/**
 * A team's absentees for the matchup card, most immediate first: players who dressed in the team's last two
 * games, then by role (lib/injury-impact.ts). Without a scorer (tests) the report order stands, IR before DTD.
 */
export function injuriesFor(all: Injury[], team: string, lineupNames: Set<string>, impact?: (id: number | null | undefined, name: string, team: string) => InjuryImpact): InjuryView[] {
    const items = all.filter(i => i && i.team === team && i.status && OUT_STATUSES.test(i.status) && !lineupNames.has(i.name.toLowerCase()));
    const display = disambiguate(items.map(i => i.name));
    const ordered = impact ? byImpact(items, i => impact(i.playerId, i.name, team)) : [...items].sort((a, b) => Number(/day-to-day/i.test(a.status ?? '')) - Number(/day-to-day/i.test(b.status ?? '')));
    return ordered
        .map(i => ({
            name: i.name,
            display: display.get(i.name) ?? i.name,
            pos: (i.position ?? '').toUpperCase(),
            status: statusShort(i.status ?? ''),
            detail: typeShort(i.type),
            returnLabel: i.returnDate && /^\d{4}-\d{2}-\d{2}/.test(i.returnDate) ? shortDate(i.returnDate.slice(0, 10)) : null,
        }))
        .slice(0, 8);
}

interface RawHistory {
    date: string;
    season?: string;
    /** null on picks made before the versioned model (legacy). */
    modelVersion?: string | null;
    homeTeam: string;
    awayTeam: string;
    homeWinProb?: number | null;
    predictedWinner: string;
    isCorrect: boolean;
    retro?: boolean;
}

const TRI_BY_SHORT = new Map(TEAM_CODES.map(t => [TEAM_NAMES[t].short, t]));

/**
 * Pick form per team: this season's graded picks, newest last, the last 10
 * where the model picked the team to win and to lose. Replaces shipping the
 * whole prediction history (460KB) to the browser. Legacy picks (no model
 * version) and coin flips (within 1 pt of 50) are not the model's calls.
 */
export function pickSummaries(hist: RawHistory[], teams?: string[]): PickSummaries {
    const want = teams ? new Set(teams) : null;
    const out: PickSummaries = {};
    const rows = hist
        .filter(h => h && h.date >= SEASON_START_DATE && !h.retro && !!h.modelVersion && !isCoinFlip(h.homeWinProb))
        .sort((a, b) => a.date.localeCompare(b.date));
    for (const h of rows) {
        for (const name of [h.homeTeam, h.awayTeam]) {
            const tri = TRI_BY_SHORT.get(name);
            if (!tri || (want && !want.has(tri))) continue;
            const s = (out[tri] ??= { pickedWin: [], pickedLose: [] });
            (h.predictedWinner === name ? s.pickedWin : s.pickedLose).push(!!h.isCorrect);
        }
    }
    for (const s of Object.values(out)) {
        s.pickedWin = s.pickedWin.slice(-10);
        s.pickedLose = s.pickedLose.slice(-10);
    }
    return out;
}

const fold = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

const seasonGamesOf = (season: string): GameRow[] => {
    try {
        return loadSeasonGames(season);
    } catch {
        return [];
    }
};

/** Starts listed per goalie. */
const STARTS = 5;
/** Seconds of another goalie's play that make a start one he was taken out of (pipeline/prop_board.py RELIEVED). */
const RELIEVED = 300;

/**
 * Each goalie's last starts, this season and last, newest last, by the rule of pipeline/prop_board.py `_starts`:
 * the season file has everyone who played in goal and the game log says who started, so a night in relief stays
 * out and a start he was pulled from stays in.
 */
export function lastStarts(seasons: { pony: ReturnType<typeof loadPonySeason>; games: { id: string; tri: string; starter: string }[] }[]): Map<string, GoalieStart[]> {
    const out = new Map<string, GoalieStart[]>();
    for (const { pony, games } of seasons) {
        if (!pony) continue;
        const starter = new Map(games.map(g => [`${g.id}|${g.tri}`, fold(g.starter ?? '')]));
        const played = new Map<string, number>();
        for (const r of pony.goalies) played.set(`${r.game}|${r.team}`, (played.get(`${r.game}|${r.team}`) ?? 0) + r.toi);
        for (const r of pony.goalies) {
            const p = pony.players.get(r.player);
            const name = p ? fold(`${p.first} ${p.last}`) : '';
            const key = `${r.game}|${r.team}`;
            if (!name || starter.get(key) !== name) continue;
            const row: GoalieStart = [r.date, r.opp, r.home ? 1 : 0, r.sa, r.ga, Math.round(r.ps * 100) / 100, r.game, Math.round(r.toi / 60), played.get(key)! - r.toi >= RELIEVED ? 1 : 0];
            out.set(name, [...(out.get(name) ?? []), row]);
        }
    }
    for (const [name, rows] of out) out.set(name, rows.sort((a, b) => a[0].localeCompare(b[0]) || a[6] - b[6]).slice(-STARTS));
    return out;
}

/** Meetings on the card. This season's are in the browser's own game log; these fill the rest. */
const MEETINGS = 5;

/** The last games between two teams in finished seasons (newest season first), newest first, from `away`'s side. */
export function pastMeetings(seasons: Iterable<GameRow[]>, away: string, home: string): Meeting[] {
    const out: Meeting[] = [];
    for (const games of seasons) {
        const met = games.filter(g => g.tri === away && g.opp === home).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
        for (const g of met) {
            const [gf, ga] = finalScore(g);
            out.push({ id: g.id, date: g.date, home: g.home, gf, ga, extra: resultOf(g.result).extra, box: boxOf(g) });
        }
        if (out.length >= MEETINGS) break;
    }
    return out.slice(0, MEETINGS);
}

/** Finished seasons' games, newest season first, each read only once a pair needs to go that far back. */
function* pastSeasons(): Generator<GameRow[]> {
    for (let season = prevSeasonId(SEASON_ID); ; season = prevSeasonId(season)) {
        const games = seasonGamesOf(season);
        if (!games.length) return;
        yield games;
    }
}

interface TierReport {
    seasons?: Record<string, { all?: { tiers?: { tier: string; n: number; correct: number }[] } }>;
}

/** The exact record behind a pick's confidence note ("55-60% favourites won 54% of 165 live picks (2026-27)"). */
export function tierRecord(note: string | null, report: TierReport | null): MatchupDetails['tier'] {
    const [, range, season] = /^(\S+)% favourites won \d+% of \d+ live picks \(([^)]+)\)/.exec(note ?? '') ?? [];
    const t = range ? report?.seasons?.[season]?.all?.tiers?.find(x => x.tier === range) : undefined;
    return t ? { range, w: t.correct, l: t.n - t.correct } : null;
}

export function getMatchupDetails(): MatchupDetailsPayload {
    let rows: RawRow[] = [];
    try {
        rows = Papa.parse<RawRow>(READ.predictions(), { header: true, skipEmptyLines: true }).data;
    } catch {
        rows = [];
    }
    const teamGoalies = readJson<Record<string, string[]>>('teamGoalies') ?? {};
    const byFold = <T,>(o: Record<string, T>) => new Map(Object.entries(o).map(([k, v]) => [fold(k), v]));
    const lines = byFold(readJson<{ goalies?: Record<string, { cur: GoalieLine | null; prev: GoalieLine | null }> }>('goalieLines')?.goalies ?? {});
    const ratings = byFold(
        readJson<Record<string, { gsax_per_game?: number | null; games_played?: number; gsax_total?: number | null; games_by_season?: Record<string, number> }>>('goalieRatings') ?? {},
    );
    const injuries = readJson<Injury[]>('injuries') ?? [];
    const impact = injuryImpactScorer();
    const goalieInjuries = new Map(injuries.filter(i => i && (i.position ?? '').toUpperCase() === 'G' && i.status && OUT_STATUSES.test(i.status)).map(i => [fold(i.name), i]));
    const playerRatings = parseRatings(readJson<unknown>('ratings'));
    const ctx = leagueContext(buildIndex(playerRatings), readJson<Record<string, DfoLineup>>('lineups') ?? {});
    // RAPM ratings are current (this season's games are in as of the file's date).
    const impactSeason = playerRatings.season ?? SEASON_ID;
    // This season's games: goalie starts here come from the same rows and function as the team page's goalie lines.
    const seasonGames = seasonGamesOf(SEASON_ID);
    const before = prevSeasonId(SEASON_ID);
    const starts = lastStarts([
        { pony: loadPonySeason(before), games: seasonGamesOf(before) },
        { pony: loadPonySeason(SEASON_ID), games: seasonGames },
    ]);
    const report = readJson<TierReport>('report');
    // Every goalie with a game this season, best rating first: no games-played floor.
    const rated = [...ratings.values()]
        .filter(r => (r.games_played ?? 0) > 0 && Number.isFinite(r.gsax_per_game))
        .map(r => r.gsax_per_game as number)
        .sort((a, b) => b - a);

    const goalieView = (name: string, starter: boolean): GoalieView => {
        const key = fold(name);
        const l = lines.get(key);
        const r = ratings.get(key);
        const g = r?.gsax_per_game;
        const gsax = typeof g === 'number' && Number.isFinite(g) ? Math.round(g * 100) / 100 : null;
        const ratedGp = typeof r?.games_played === 'number' && r.games_played > 0 ? r.games_played : 0;
        const cur = goalieStartsGsax(seasonGames, name);
        const inj = goalieInjuries.get(key);
        return {
            name,
            starter,
            cur: l?.cur ?? null,
            prev: l?.prev ?? null,
            gsaxPerGame: gsax,
            gsaxSeason: gsax == null ? null : gsaxWindow(Object.keys(r?.games_by_season ?? {}), ratedGp > 0),
            // Per start, as the team page's GSAx/GS column shows it.
            gsaxCur: cur.gsax != null && cur.gs > 0 ? Number((cur.gsax / cur.gs).toFixed(2)) : null,
            gsaxCurGp: cur.gs,
            injury: inj
                ? {
                      status: statusShort(inj.status ?? ''),
                      returnLabel: inj.returnDate && /^\d{4}-\d{2}-\d{2}/.test(inj.returnDate) ? shortDate(inj.returnDate.slice(0, 10)) : null,
                  }
                : null,
            rank: ratedGp > 0 && g != null ? { rank: rated.indexOf(g) + 1, outOf: rated.length } : null,
            ...(starter ? { starts: starts.get(key) ?? [] } : {}),
        };
    };

    const games: Record<string, MatchupDetails> = {};
    for (const row of rows) {
        const start = str(row.start_time_utc) ?? (str(row.game_date) ? `${str(row.game_date)}T23:00:00Z` : null);
        const id = str(row.nhl_game_id);
        if (!id) continue;
        const sideDetails = (s: 'home' | 'away'): SideDetails => {
            const tri = str(row[`${s}_abbrev`]) ?? '';
            const lu = json<Record<string, unknown> | null>(row[`${s}_lineup`], null);
            const view = lineupView(ctx, lu as DfoLineup | null, tri);
            const lineupNames = new Set(Object.values(view?.lines ?? {}).flat().filter(p => !p.out).map(p => p.name.toLowerCase()));
            const starter = str(row[`${s}_goalie_confirmed`]) ?? str(row[`${s}_starter`])?.replace(/\s*\(.*\)\s*$/, '') ?? null;
            // Tandem from the fresh team_goalies.json; the projected starter leads.
            const tandem = [...new Set([...(starter ? [starter] : []), ...(teamGoalies[tri] ?? [])])].slice(0, 3);
            const news = json<SideDetails['news']>(row[`${s}_news`], []);
            const meta = (k: string) => (lu && typeof lu[k] === 'string' ? (lu[k] as string) : null);
            return {
                lines: view?.lines ?? {},
                lineImpacts: view?.lineImpacts ?? {},
                grade: view?.grade ?? null,
                lineupSource: meta('lineup_source'),
                lineupUpdatedAt: meta('updated_at') ?? meta('fetched_at'),
                injuries: injuriesFor(injuries, tri, lineupNames, impact),
                goalies: tandem.map(n => goalieView(n, n === starter)),
                recent: parseRecent(row[`${s}_l7_games`]),
                news: matchupNews(Array.isArray(news) ? news : [], start),
            };
        };
        games[id] = {
            home: sideDetails('home'),
            away: sideDetails('away'),
            impactSeason,
            meetings: pastMeetings(pastSeasons(), str(row.away_abbrev) ?? '', str(row.home_abbrev) ?? ''),
            tier: tierRecord(str(row.confidence_note), report),
        };
    }
    const teams = [...new Set(rows.flatMap(r => [str(r.home_abbrev), str(r.away_abbrev)]).filter((t): t is string => !!t))];
    return { generatedAt: new Date().toISOString(), games, picks: pickSummaries(readJson<RawHistory[]>('history') ?? [], teams) };
}

/** Days of team news a matchup's News tab covers, back from puck drop. */
export const NEWS_DAYS = 7;

/**
 * A matchup's player news: the newest note per player from the NEWS_DAYS before puck drop (or now
 * without a start time), newest first. Goalie-start notes are left out: the goalie panels show starters.
 */
export function matchupNews(items: SideDetails['news'], startIso: string | null, now = Date.now()): SideDetails['news'] {
    const ref = startIso ? Date.parse(startIso) : now;
    const from = (Number.isFinite(ref) ? ref : now) - NEWS_DAYS * 86_400_000;
    const at = (n: SideDetails['news'][number]) => Date.parse(n.timestamp ?? `${n.date}T12:00:00Z`);
    const seen = new Set<string>();
    return items
        .filter(n => n && typeof n.news === 'string' && typeof n.player === 'string')
        .filter(n => !/goalie/i.test(n.category ?? '') || !/start/i.test(n.category ?? ''))
        .filter(n => at(n) >= from)
        .sort((a, b) => at(b) - at(a))
        .filter(n => {
            const k = n.player.toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        });
}
