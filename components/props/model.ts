/**
 * The /props board: types for public/data/props.json (pipeline/prop_board.py)
 * and the pure logic behind the table — categories, lines, hit rates, edge,
 * linemate boosts, filters and sorting — and behind its opened row.
 */

import type { GoalieStart } from '@/lib/goalie-start';
import { divisionOf } from '@/lib/pony/teams';

/** [date, opp, home, toi, g, a, sog, ppp, prevSeason, attempts, gameId] (the last two missing in older files) */
export type LogRow = [string, string, number, number, number, number, number, number, number, (number | null)?, number?];

export interface BookPrice {
    over: number | null;
    under?: number | null;
    /** Implied P(over): de-vigged for two-way markets, raw (vig included) for one-way ones. */
    imp: number | null;
    devig: boolean;
}

export interface PropPlayer {
    id: number;
    name: string;
    team: string;
    pos: string;
    unit: string | null;
    pp: number | null;
    /** On tonight's lineup against his last one; 'new' = back in it. */
    move: 'up' | 'down' | 'new' | null;
    mates: number[];
    gp: number;
    gp_prev: number;
    cur: Record<string, number>;
    prev: Record<string, number>;
    log: LogRow[];
    game?: number;
    opp?: string;
    home?: number;
    toi?: number;
    fair?: Record<string, number>;
    /** pony xG expected count tonight, by category (the mean behind the fair prices). */
    proj?: Partial<Record<CategoryKey, number>>;
    book?: Record<string, BookPrice>;
    /** Hits per prop key over his latest games against tonight's opponent. */
    vs?: Split;
}

export interface GoalieInfo {
    name: string;
    /** DailyFaceoff: Confirmed / Likely / Unconfirmed */
    status: string | null;
    /** pony xG goals saved above expected per game (regressed). */
    gsax: number | null;
}

export interface PropGame {
    id: number;
    start: string;
    /** 1 = starts before 5 PM at the rink (null or missing: not known). */
    day?: number | null;
    state?: string;
    home: string;
    away: string;
    home_xg: number | null;
    away_xg: number | null;
    total: string | null;
    priced: boolean;
    goalies?: { home: GoalieInfo | null; away: GoalieInfo | null };
    /** Days since each side's last game (1 = played yesterday). */
    rest?: { home: number | null; away: number | null };
}

/** Games played and hits per prop key. */
export type Split = { n: number } & Record<string, number>;

/** What a skater did in games like tonight's: the last 20 of them, then his hits in this season's, in last season's and in those against tonight's opponent. */
export interface LikeTonight {
    log: LogRow[];
    cur: Split;
    prev: Split;
    vs: Split;
}

/** /props/like-tonight: the above for everyone on the slate, by player id. */
export interface LikeTonightDoc {
    slate_date: string;
    players: Record<string, LikeTonight>;
}

/**
 * One game in a skater's own file (public/data/skater_log/<id>.json, pipeline/skater_log.py):
 * [date, opp, home, toi, g, a, sog, ppp, attempts, gameId, team, ppToi, ixG, ppGoals, day, b2b],
 * every regular-season game since 2022-23, oldest first.
 */
export type SkaterLogRow = [string, string, number, number | null, number, number, number, number, number | null, number, string, number | null, number | null, number | null, number | null, number];

/** [slot (LW/C/RW/LD/RD, '' when unknown), name, player id (null without a game log)] */
export type ChartRow = [string, string, number | null];
/** A team's posted units: f1-f4, d1-d3 and the power-play units pp1 / pp2. */
export type TeamChart = Record<string, ChartRow[]>;

/** What a unit has done (pipeline/line_units.py); the lists follow the posted chart's order. */
export interface UnitStats {
    /** Its team's last 20 games, oldest first: "1" they played as a unit, "0" they did not, "-" nothing to go by. */
    last: string;
    /** Games as a unit this season. */
    gp: number;
    /** Each member's part of its shots and of its assists, in %. */
    shots: number[];
    assists: number[];
}

/** [value, league rank], and for the penalty kill the power plays killed and faced. */
export type AllowedCell = [number, number, number?, number?];

/** public/data/props_detail.json: what the opened rows share, fetched when the first one opens. */
export interface PropsDetailDoc {
    generated_at: string;
    slate_date: string;
    lineups?: Record<string, TeamChart>;
    units?: Record<string, Record<string, UnitStats>>;
    /** Per team and stat, one cell per window (szn, l20, l10, h, a); see ALLOWED_FOR. */
    allowed?: { windows: string[]; teams: Record<string, Record<string, (AllowedCell | null)[]>> };
    /** The last starts of tonight's goalies by name. */
    starts?: { goalies: Record<string, GoalieStart[]> };
}

/**
 * What a team gives up. The first five are to one position group (keyed sogF, sogD ...), the rest to
 * everyone; `pk` is its penalty kill in %. Ranks run from the most given up, `pk` from the best kill.
 */
export type AllowedStat = 'sog' | 'g' | 'a' | 'pts' | 'ppp' | 'att' | 'xga' | 'ppo' | 'pk';

/** What bears on each prop category, the closest first: that one is the board's column too. */
export const ALLOWED_FOR: Record<CategoryKey, AllowedStat[]> = { sog: ['sog', 'att', 'ppo'], g: ['g', 'xga', 'sog'], pts: ['pts', 'xga', 'pk'], a: ['a', 'xga', 'pk'], ppp: ['pk', 'ppo', 'ppp'] };

/** Forwards or defencemen, for the stats kept by position; null for the rest. */
export const groupFor = (stat: AllowedStat, pos: string): 'F' | 'D' | null => (stat === 'sog' || stat === 'g' || stat === 'a' || stat === 'pts' || stat === 'ppp' ? (pos === 'D' ? 'D' : 'F') : null);

/** A rank counted from the softest matchup: the most given up, or the worst kill. */
export const softRank = (stat: AllowedStat, rank: number, teams: number): number => (stat === 'pk' ? teams + 1 - rank : rank);

/**
 * A skater's even-strength unit and power-play unit as chart rows. Without the
 * posted chart (detail still loading or failed) the rows come from props.json:
 * the same players, no slots.
 */
export function unitsFor(p: PropPlayer, chart: TeamChart | null | undefined, players: PropPlayer[]): { ev: ChartRow[]; pp: ChartRow[] } {
    const row = (m: PropPlayer): ChartRow => ['', m.name, m.id];
    const byId = new Map(players.map(x => [x.id, x]));
    const ev = (p.unit && chart?.[p.unit.toLowerCase()]) || (p.unit ? [p, ...p.mates.map(id => byId.get(id)).filter((m): m is PropPlayer => !!m)].map(row) : []);
    const pp = !p.pp ? [] : (chart?.[`pp${p.pp}`] ?? players.filter(m => m.team === p.team && m.pp === p.pp).map(row));
    return { ev, pp };
}

export interface PropsDoc {
    generated_at: string;
    season: string;
    prev_season: string;
    slate_date: string;
    log_games: number;
    games: PropGame[];
    /** This season's value and rank per team and stat (the by-position ones and pk); missing in older files. */
    allowed?: Record<string, Record<string, [number, number]>>;
    players: PropPlayer[];
    book_source: string | null;
    book_fetched_at: string | null;
}

/** The board cut to one game: its skaters and nobody else's. */
export const onlyGame = (doc: PropsDoc, id: number): PropsDoc => ({ ...doc, games: doc.games.filter(g => g.id === id), players: doc.players.filter(p => p.game === id) });

export type CategoryKey = 'sog' | 'g' | 'pts' | 'a' | 'ppp';

export interface Line {
    /** Prop key in props.json (fair / book / cur / prev). */
    key: string;
    /** Count needed to cash the over. */
    k: number;
    label: string;
}

export interface Category {
    key: CategoryKey;
    label: string;
    /** Column heading for the stat in a game log. */
    stat: string;
    lines: Line[];
    /** The hit rate that lights a cell all the way: goals and power-play points top out far below shots. */
    full: number;
    /** Count for one log row. */
    value: (r: LogRow) => number;
}

export const CATEGORIES: Category[] = [
    {
        key: 'sog',
        label: 'SOG',
        stat: 'SOG',
        lines: [
            { key: 'sog15', k: 2, label: 'o1.5' },
            { key: 'sog25', k: 3, label: 'o2.5' },
            { key: 'sog35', k: 4, label: 'o3.5' },
            { key: 'sog45', k: 5, label: 'o4.5' },
        ],
        full: 1,
        value: r => r[6],
    },
    { key: 'g', label: 'Goals', stat: 'G', lines: [{ key: 'atg', k: 1, label: 'Anytime' }], full: 0.6, value: r => r[4] },
    {
        key: 'pts',
        label: 'Points',
        stat: 'PTS',
        lines: [
            { key: 'p1', k: 1, label: 'o0.5' },
            { key: 'p2', k: 2, label: 'o1.5' },
        ],
        full: 1,
        value: r => r[4] + r[5],
    },
    { key: 'a', label: 'Assists', stat: 'A', lines: [{ key: 'a1', k: 1, label: 'o0.5' }], full: 1, value: r => r[5] },
    { key: 'ppp', label: 'PPP', stat: 'PPP', lines: [{ key: 'ppp1', k: 1, label: 'o0.5' }], full: 0.6, value: r => r[7] },
];

export const categoryOf = (key: CategoryKey): Category => CATEGORIES.find(c => c.key === key) ?? CATEGORIES[0];

/** 'book' = each skater's own posted line (SOG only; other categories have one line). */
export type LineChoice = 'book' | string;

/** The line a row is graded on: his posted line when `choice` is 'book' and he has one. */
export function lineFor(p: PropPlayer, cat: Category, choice: LineChoice): Line {
    if (choice !== 'book') return cat.lines.find(l => l.key === choice) ?? cat.lines[0];
    if (cat.lines.length === 1) return cat.lines[0];
    const posted = cat.lines.filter(l => p.book?.[l.key]?.over != null);
    if (!posted.length) return cat.lines[0];
    // Several posted lines (alternates): the one priced closest to even.
    return posted.reduce((best, l) => (Math.abs((p.book![l.key].imp ?? 0.5) - 0.5) < Math.abs((p.book![best.key].imp ?? 0.5) - 0.5) ? l : best));
}

export interface Rate {
    hits: number;
    n: number;
}

export const pct = (r: Rate | null | undefined): number | null => (r && r.n ? r.hits / r.n : null);
/** Too few games to say much: shown without its light. */
export const isThin = (r: Rate): boolean => r.n < 5;

/** Hits over the last `n` logged games (fewer when the log is shorter). */
export function lastN(p: PropPlayer, cat: Category, line: Line, n: number): Rate {
    const rows = p.log.slice(-n);
    return { hits: rows.filter(r => cat.value(r) >= line.k).length, n: rows.length };
}

/** Consecutive games, newest first, that cleared the line. */
export function streak(p: PropPlayer, cat: Category, line: Line): number {
    let s = 0;
    for (let i = p.log.length - 1; i >= 0 && cat.value(p.log[i]) >= line.k; i--) s++;
    return s;
}

export const seasonRate = (p: PropPlayer, line: Line): Rate => ({ hits: p.cur[line.key] ?? 0, n: p.gp });
export const prevRate = (p: PropPlayer, line: Line): Rate => ({ hits: p.prev[line.key] ?? 0, n: p.gp_prev });
/** Against tonight's opponent (no games, or no opponent tonight: n = 0). */
export const h2hRate = (p: PropPlayer, line: Line): Rate => ({ hits: p.vs?.[line.key] ?? 0, n: p.vs?.n ?? 0 });

/** Fair minus book implied, in probability points (null without both). */
export function edge(p: PropPlayer, line: Line): number | null {
    const f = p.fair?.[line.key];
    const b = p.book?.[line.key]?.imp;
    return f != null && b != null ? f - b : null;
}

/** American price, grouped and with a true minus: "+1,500", "−150", "EVEN". */
export function american(p: number | null | undefined): string {
    if (p == null) return '—';
    if (Math.abs(p) === 100) return 'EVEN';
    const abs = Math.abs(p).toLocaleString('en-US');
    return p > 0 ? `+${abs}` : `−${abs}`;
}

/** Fair American price for a probability. */
export function fairAmerican(prob: number | null | undefined): string {
    if (prob == null || prob <= 0 || prob >= 1) return '—';
    const v = prob >= 0.5 ? -Math.round((100 * prob) / (1 - prob)) : Math.round((100 * (1 - prob)) / prob);
    return american(v);
}

export const ELITE_IMP = 2 / 3; // -200 or shorter to record a point
export const PLUS_MONEY = 0.5;

export interface Boost {
    mate: PropPlayer;
    /** Linemate's 1+ point price (book when posted, else fair). */
    imp: number;
    fromBook: boolean;
    /** Shares the forward line (true) or only the PP unit (false). */
    line: boolean;
}

const pointImp = (p: PropPlayer): { imp: number; fromBook: boolean } | null => {
    const b = p.book?.p1?.imp;
    if (b != null) return { imp: b, fromBook: true };
    const f = p.fair?.p1;
    return f != null ? { imp: f, fromBook: false } : null;
};

/**
 * A plus-money point scorer skating with a linemate priced -200 or shorter to
 * record a point, on his forward line or his power-play unit. Returns the
 * strongest such linemate.
 */
export function boostFor(p: PropPlayer, byId: Map<number, PropPlayer>): Boost | null {
    const own = pointImp(p);
    if (!own || own.imp >= PLUS_MONEY || p.game == null) return null;
    const candidates: Boost[] = [];
    for (const id of p.mates) {
        const m = byId.get(id);
        const mi = m && pointImp(m);
        if (m && mi && mi.imp >= ELITE_IMP) candidates.push({ mate: m, ...mi, line: true });
    }
    if (p.pp) {
        for (const m of byId.values()) {
            if (m.id === p.id || m.team !== p.team || m.pp !== p.pp || p.mates.includes(m.id)) continue;
            const mi = pointImp(m);
            if (mi && mi.imp >= ELITE_IMP) candidates.push({ mate: m, ...mi, line: false });
        }
    }
    if (!candidates.length) return null;
    return candidates.sort((a, b) => Number(b.line) - Number(a.line) || b.imp - a.imp)[0];
}

export type View = 'tonight' | 'league';

export interface Filter {
    q: string;
    games: number[];
    /** One team's skaters. */
    team: string | null;
    pos: 'all' | 'F' | 'D';
    role: 'all' | 'top6' | 'pp1';
    priced: boolean;
    boost: boolean;
    hot: boolean;
}

export const DEFAULT_FILTER: Filter = { q: '', games: [], team: null, pos: 'all', role: 'all', priced: false, boost: false, hot: false };

const fold = (s: string) =>
    s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();

/** Tonight's opponent on the stat closest to the category, over the season. */
export interface Against {
    stat: AllowedStat;
    group: 'F' | 'D' | null;
    value: number;
    rank: number;
    /** From the softest matchup in the league (1). */
    soft: number;
}

function against(doc: PropsDoc, p: PropPlayer, cat: Category): Against | null {
    const stat = ALLOWED_FOR[cat.key][0];
    const group = groupFor(stat, p.pos);
    const cell = p.opp ? doc.allowed?.[p.opp]?.[`${stat}${group ?? ''}`] : null;
    return cell ? { stat, group, value: cell[0], rank: cell[1], soft: softRank(stat, cell[1], Object.keys(doc.allowed!).length) } : null;
}

export interface Row {
    p: PropPlayer;
    /** Whose games the tape and the rates count: `p` himself, or `p` with only his games like tonight's. */
    seen: PropPlayer;
    /** What makes a game like tonight's, while the board counts only those. */
    cuts: Cut[] | null;
    line: Line;
    l5: Rate;
    l10: Rate;
    l20: Rate;
    szn: Rate;
    h2h: Rate;
    fair: number | null;
    imp: number | null;
    edge: number | null;
    streak: number;
    boost: Boost | null;
    opp: Against | null;
    /** pony xG expected count tonight for the category. */
    proj: number | null;
    /** Shot attempts per game, last 10. */
    att: number | null;
    hot: boolean;
}

/** L5 hit rate clearly above his longer baseline (season, else last season), over all his games. */
function isHot(p: PropPlayer, cat: Category, line: Line): boolean {
    const l5 = lastN(p, cat, line, 5);
    const szn = seasonRate(p, line);
    const base = pct(szn.n >= 10 ? szn : prevRate(p, line));
    return l5.n === 5 && base != null && pct(l5)! - base >= 0.25;
}

/** `like`: count only games like tonight's in the tape, the hit rates and the streak. His form and usage stay as they are. */
export function buildRows(doc: PropsDoc, view: View, cat: Category, choice: LineChoice, like: LikeTonightDoc | null = null): Row[] {
    const byId = new Map(doc.players.map(p => [p.id, p]));
    const games = new Map(doc.games.map(g => [g.id, g]));
    const list = view === 'tonight' ? doc.players.filter(p => p.game != null) : doc.players;
    return list.map(p => {
        const line = view === 'league' && choice === 'book' ? cat.lines[0] : lineFor(p, cat, choice);
        const seen = like ? seenAs(p, like.players[p.id]) : p;
        const game = games.get(p.game ?? -1);
        return {
            p,
            seen,
            cuts: like && game ? tonightCuts(p, game) : null,
            line,
            l5: lastN(seen, cat, line, 5),
            l10: lastN(seen, cat, line, 10),
            l20: lastN(seen, cat, line, 20),
            szn: seasonRate(seen, line),
            h2h: h2hRate(seen, line),
            fair: p.fair?.[line.key] ?? null,
            imp: p.book?.[line.key]?.imp ?? null,
            edge: edge(p, line),
            streak: streak(seen, cat, line),
            boost: cat.key === 'pts' || cat.key === 'a' ? boostFor(p, byId) : null,
            opp: against(doc, p, cat),
            proj: p.proj?.[cat.key] ?? null,
            att: attemptsPer(p.log.slice(-10)),
            hot: isHot(p, cat, line),
        };
    });
}

export function filterRows(rows: Row[], f: Filter): Row[] {
    const q = fold(f.q.trim());
    return rows.filter(({ p, imp, boost, hot }) => {
        if (q && !fold(p.name).includes(q) && !p.team.toLowerCase().includes(q)) return false;
        if (f.games.length && (p.game == null || !f.games.includes(p.game))) return false;
        if (f.team && p.team !== f.team) return false;
        if (f.pos === 'F' && p.pos === 'D') return false;
        if (f.pos === 'D' && p.pos !== 'D') return false;
        if (f.role === 'top6' && !['F1', 'F2', 'D1', 'D2'].includes(p.unit ?? '')) return false;
        if (f.role === 'pp1' && p.pp !== 1) return false;
        if (f.priced && imp == null) return false;
        if (f.boost && !boost) return false;
        if (f.hot && !hot) return false;
        return true;
    });
}

export type SortKey = 'name' | 'opp' | 'toi' | 'proj' | 'att' | 'l5' | 'l10' | 'l20' | 'szn' | 'h2h' | 'imp' | 'fair' | 'edge' | 'streak';

export const FIRST_DIR: Partial<Record<SortKey, 'asc' | 'desc'>> = { name: 'asc', opp: 'asc' };

function sortValue(r: Row, key: SortKey): number | string | null {
    switch (key) {
        case 'name':
            return r.p.name;
        case 'opp':
            return r.opp?.soft ?? null;
        case 'toi':
            return r.p.toi ?? null;
        case 'proj':
            return r.proj;
        case 'att':
            return r.att;
        case 'l5':
            return pct(r.l5);
        case 'l10':
            return pct(r.l10);
        case 'l20':
            return pct(r.l20);
        case 'szn':
            return pct(r.szn);
        case 'h2h':
            return pct(r.h2h);
        case 'imp':
            return r.imp;
        case 'fair':
            return r.fair;
        case 'edge':
            return r.edge;
        case 'streak':
            return r.streak;
    }
}

/**
 * Sorted copy; missing values always last, ties broken by fair % then name. While only games like tonight's
 * count, a rate from too few of them also comes after the rest: 1 of 1 is not the best trend.
 */
export function sortRows(rows: Row[], key: SortKey, dir: 'asc' | 'desc'): Row[] {
    const sign = dir === 'asc' ? 1 : -1;
    const thin = (r: Row) => !!r.cuts && (key === 'l5' || key === 'l10' || key === 'l20' || key === 'szn' || key === 'h2h') && isThin(r[key]);
    return [...rows].sort((a, b) => {
        const va = sortValue(a, key);
        const vb = sortValue(b, key);
        if (va == null && vb != null) return 1;
        if (vb == null && va != null) return -1;
        if (thin(a) !== thin(b)) return thin(a) ? 1 : -1;
        if (va != null && vb != null && va !== vb) {
            return typeof va === 'string' ? sign * va.localeCompare(String(vb)) : sign * ((va as number) - (vb as number));
        }
        return (b.fair ?? -1) - (a.fair ?? -1) || a.p.name.localeCompare(b.p.name);
    });
}

/** Default sort for a view: edge when the slate is priced, else last-10 hit rate. */
export const defaultSort = (rows: Row[]): SortKey => (rows.some(r => r.edge != null) ? 'edge' : 'l10');

/** "2026-10-03" → "Oct 3". */
export function shortDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** "C. McDavid" for narrow screens. */
export function shortName(name: string): string {
    const parts = name.split(' ');
    return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : name;
}

export const mean = (xs: (number | null | undefined)[]): number | null => {
    const v = xs.filter((x): x is number => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/** Season start year of a game date (seasons roll over on July 1). */
export const seasonStart = (iso: string): number => {
    const [y, m] = iso.split('-').map(Number);
    return m >= 7 ? y : y - 1;
};

/** "2025-11-03" → "25-26" */
export const seasonLabel = (iso: string): string => {
    const y = seasonStart(iso);
    return `${String(y).slice(2)}-${String(y + 1).slice(2)}`;
};

/** Shot attempts per game, over the games that carry them. */
export const attemptsPer = (log: LogRow[]): number | null => mean(log.map(r => r[9]));

/* ---- The opened row ---- */

/** One of his games: the log row the categories read and, from his own file, the rest (absent until that has loaded). */
export interface Game {
    r: LogRow;
    /** Seasons ago: 0 = this one. */
    ago: number;
    /** Power-play minutes. */
    pp?: number | null;
    /** pony xG of his unblocked attempts; null in a game the shot scrape missed. */
    xg?: number | null;
    /** How many of his power-play points were goals. */
    ppg?: number | null;
    /** Puck drop before 5 PM at the rink. */
    day?: boolean | null;
    /** His team had played the night before. */
    b2b?: boolean;
    /** Against a team in his own division. */
    division?: boolean;
}

/** His games from his own file, or from the board's last 20 without it. */
export const fromLog = (rows: SkaterLogRow[], current: number): Game[] =>
    rows.map(([date, opp, home, toi, g, a, sog, ppp, att, id, team, pp, xg, ppg, day, b2b]) => {
        const ago = current - seasonStart(date);
        return { r: [date, opp, home, toi ?? 0, g, a, sog, ppp, ago > 0 ? 1 : 0, att, id], ago, pp, xg, ppg, day: day == null ? null : day === 1, b2b: b2b === 1, division: divisionOf(team) === divisionOf(opp) };
    });
export const fromBoard = (p: PropPlayer): Game[] => p.log.map(r => ({ r, ago: r[8] }));

/** A situation his games can be cut to. */
export type Cut = 'home' | 'road' | 'day' | 'night' | 'div' | 'nondiv' | 'vs' | 'b2b' | 'cur' | 'prev';

const CUTS: Record<Cut, { kind: string; has: (g: Game, opp: string | undefined) => boolean }> = {
    home: { kind: 'venue', has: g => g.r[2] === 1 },
    road: { kind: 'venue', has: g => g.r[2] === 0 },
    day: { kind: 'time', has: g => g.day === true },
    night: { kind: 'time', has: g => g.day === false },
    div: { kind: 'opp', has: g => g.division === true },
    nondiv: { kind: 'opp', has: g => g.division === false },
    vs: { kind: 'opp', has: (g, opp) => g.r[1] === opp },
    b2b: { kind: 'rest', has: g => g.b2b === true },
    cur: { kind: 'season', has: g => g.ago === 0 },
    prev: { kind: 'season', has: g => g.ago === 1 },
};

export const inCut = (g: Game, c: Cut, opp: string | undefined): boolean => CUTS[c].has(g, opp);
/** The games that fit every cut. */
export const cutGames = (games: Game[], cuts: Cut[], opp: string | undefined): Game[] => games.filter(g => cuts.every(c => CUTS[c].has(g, opp)));
/** One more cut: it stacks on the others and takes the place of its own kind (Road for Home). */
export const withCut = (cuts: Cut[], c: Cut): Cut[] => [...cuts.filter(x => CUTS[x].kind !== CUTS[c].kind), c];
export const toggleCut = (cuts: Cut[], c: Cut): Cut[] => (cuts.includes(c) ? cuts.filter(x => x !== c) : withCut(cuts, c));
export const sameCuts = (a: Cut[], b: Cut[]): boolean => a.length === b.length && a.every(c => b.includes(c));

/** The cuts his game tonight fits. */
export function tonightCuts(p: Pick<PropPlayer, 'home'>, game: PropGame): Cut[] {
    const cuts: Cut[] = [p.home ? 'home' : 'road'];
    if (game.day != null) cuts.push(game.day ? 'day' : 'night');
    cuts.push(divisionOf(game.home) === divisionOf(game.away) ? 'div' : 'nondiv');
    if ((p.home ? game.rest?.home : game.rest?.away) === 1) cuts.push('b2b');
    return cuts;
}

export const rateOf = (games: Game[], cat: Category, line: Line): Rate => ({ hits: games.filter(g => cat.value(g.r) >= line.k).length, n: games.length });

/** The windows of the hit rates; the rest are cuts. */
export type Window = 'l5' | 'l10' | 'l20';
export type Spot = Window | Cut;
export const isWindow = (s: Spot): s is Window => s === 'l5' || s === 'l10' || s === 'l20';

/**
 * A hit rate under the cuts in force. A window is the newest games that fit them all; a cut's own rate
 * is what picking it would give (Road under Night: night games on the road), over this season and last,
 * or over his last 10 meetings with tonight's opponent. Without his own file only the board's rates are known.
 */
export function spotRate(spot: Spot, p: PropPlayer, cat: Category, line: Line, games: Game[] | null, cuts: Cut[]): Rate | null {
    if (!games) {
        if (isWindow(spot)) return lastN(p, cat, line, Number(spot.slice(1)));
        return spot === 'cur' ? seasonRate(p, line) : spot === 'prev' ? prevRate(p, line) : spot === 'vs' ? h2hRate(p, line) : null;
    }
    if (isWindow(spot)) return rateOf(cutGames(games, cuts, p.opp).slice(-Number(spot.slice(1))), cat, line);
    const fit = cutGames(games, withCut(cuts, spot), p.opp);
    return rateOf(spot === 'vs' ? fit.slice(-10) : fit.filter(g => g.ago <= 1), cat, line);
}

/** The games like tonight's among all of his, counted as the opened row counts them. */
export function likeTonight(p: PropPlayer, game: PropGame, games: Game[]): LikeTonight {
    const cuts = tonightCuts(p, game);
    const split = (spot: Cut): Split => {
        const out: Split = { n: 0 };
        for (const cat of CATEGORIES) {
            for (const line of cat.lines) {
                const r = spotRate(spot, p, cat, line, games, cuts)!;
                out.n = r.n;
                out[line.key] = r.hits;
            }
        }
        return out;
    };
    return { log: cutGames(games, cuts, p.opp).slice(-20).map(g => g.r), cur: split('cur'), prev: split('prev'), vs: split('vs') };
}

const NO_GAMES: LikeTonight = { log: [], cur: { n: 0 }, prev: { n: 0 }, vs: { n: 0 } };
/** The skater with only his games like tonight's; none when they are not known. */
const seenAs = (p: PropPlayer, { log, cur, prev, vs }: LikeTonight = NO_GAMES): PropPlayer => ({ ...p, log, cur, gp: cur.n, prev, gp_prev: prev.n, vs });

/** The line his hit rates are read against: the book's chance of the over, else pony xG's, else his season rate. */
export interface Bar {
    by: 'book' | 'model' | 'season';
    v: number;
}

export function barFor(p: PropPlayer, line: Line): Bar | null {
    const book = p.book?.[line.key]?.imp;
    if (book != null) return { by: 'book', v: book };
    const fair = p.fair?.[line.key];
    if (fair != null) return { by: 'model', v: fair };
    const szn = pct(seasonRate(p, line)) ?? pct(prevRate(p, line));
    return szn != null ? { by: 'season', v: szn } : null;
}

export type UsageKey = 'toi' | 'pp' | 'sog' | 'att' | 'xg';

/** The usage that drives each prop category, the closest first. */
export const USAGE_FOR: Record<CategoryKey, UsageKey[]> = { sog: ['sog', 'att', 'toi', 'pp'], g: ['xg', 'att', 'toi', 'pp'], pts: ['toi', 'pp', 'xg'], a: ['toi', 'pp'], ppp: ['pp', 'toi'] };

export interface Usage {
    key: UsageKey;
    /** His last 5 games and his last 20. */
    now: number | null;
    base: number | null;
}

/** Ice time, power-play time, shots, attempts and pony xG per game: his last 5 games against his last 20. */
export function usage(games: Game[]): Usage[] {
    const both = (key: UsageKey, f: (last: TapeTotals) => number | null): Usage => ({ key, now: f(tapeTotals(games.slice(-5))), base: f(tapeTotals(games.slice(-20))) });
    return [both('toi', t => t.toi), both('pp', t => t.pp), both('sog', t => t.sog), both('att', t => t.att), both('xg', t => (t.xg ? t.xg.xg / t.xg.n : null))];
}

export interface TapeTotals {
    n: number;
    g: number;
    a: number;
    ppp: number;
    /** Power-play goals (null without his own file). */
    ppg: number | null;
    sog: number | null;
    att: number | null;
    toi: number | null;
    pp: number | null;
    /** Goals and pony xG over the games the shot scrape covers. */
    xg: { n: number; g: number; xg: number } | null;
}

/** The line above a tape: counts as totals, volume and minutes per game. */
export function tapeTotals(games: Game[]): TapeTotals {
    const sum = (f: (t: Game) => number) => games.reduce((s, t) => s + f(t), 0);
    const shot = games.filter(t => t.xg != null);
    return {
        n: games.length,
        g: sum(t => t.r[4]),
        a: sum(t => t.r[5]),
        ppp: sum(t => t.r[7]),
        ppg: games.some(t => t.ppg == null) ? null : sum(t => t.ppg ?? 0),
        sog: mean(games.map(t => t.r[6])),
        att: attemptsPer(games.map(t => t.r)),
        toi: mean(games.map(t => t.r[3])),
        pp: mean(games.map(t => t.pp)),
        xg: shot.length ? { n: shot.length, g: shot.reduce((s, t) => s + t.r[4], 0), xg: shot.reduce((s, t) => s + (t.xg ?? 0), 0) } : null,
    };
}

/** Tries stacked on a game's count that did not become one: attempts that missed or were blocked, or saved shots on the goals tape. */
export const tried = (cat: Category, r: LogRow): number => Math.max(0, cat.key === 'sog' ? (r[9] ?? 0) - r[6] : cat.key === 'g' ? r[6] - r[4] : 0);

/** How many of a stack's pucks are goals, where it mixes goals and assists (Points, PPP). */
export const goalsIn = (cat: Category, g: Game): number | null => (cat.key === 'pts' ? g.r[4] : cat.key === 'ppp' ? (g.ppg ?? null) : null);
