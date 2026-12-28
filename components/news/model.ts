/**
 * News feed shaping for /news: de-duplicate, collapse same-player updates into
 * one card with a timeline, tag, and group under tonight's matchups.
 * Pure — runs on the server and in tests.
 */

export interface RawNewsItem {
    player: string;
    news: string;
    category?: string;
    date?: string;
    timestamp?: string;
}

export type NewsKind = 'goalie' | 'injury' | 'returning' | 'lineup' | 'transaction' | 'other';
export type NewsFilter = 'all' | 'goalies' | 'injuries' | 'lineups';

/** The league list holds 30 days of news (hundreds of cards): the newest page first, More for the rest. */
export const REST_PAGE = 60;

export interface NewsUpdate {
    text: string;
    category: string;
    kind: NewsKind;
    /** ISO timestamp (UTC) or YYYY-MM-DD. */
    at: string;
}

export interface NewsCard {
    id: string;
    player: string;
    team: string;
    /** Newest first. */
    updates: NewsUpdate[];
    kind: NewsKind;
}

export interface GameRef {
    id: string | number;
    home: string;
    away: string;
    startUtc: string | null;
    /** When each team's previous game ended (ISO UTC), if known. Older items are not filed under this game. */
    prevEndUtc?: Partial<Record<string, string | null>>;
    /** Full team names by tricode (for "references the opponent"). */
    names?: Partial<Record<string, string>>;
}

/** Was an update (ISO instant or YYYY-MM-DD) posted after `endIso`? Date-only values compare by Eastern date. */
function postedAfter(at: string, endIso: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(at)
        ? at > new Date(endIso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
        : Date.parse(at) >= Date.parse(endIso);
}

/** Starter, warmup and line/scratch notes are about one game. Roster moves (recalls, send-downs, waivers) are not. */
export function isGameSpecific(u: NewsUpdate): boolean {
    return u.kind === 'goalie' || (u.kind === 'lineup' && /line|scratch/i.test(u.category));
}

/**
 * Drop starter/lineup notes about games that are already final (posted before
 * the team's latest finished game ended, `lastEnd`, ISO UTC by tricode): a card
 * whose newest update is one goes, and older ones leave the timeline of the
 * cards that stay. Injury, return and transaction items stay.
 */
export function dropSpent(cards: NewsCard[], lastEnd: Partial<Record<string, string | null>>): NewsCard[] {
    const out: NewsCard[] = [];
    for (const c of cards) {
        const end = lastEnd[c.team];
        const spent = (u: NewsUpdate) => !!end && !!u.at && isGameSpecific(u) && !postedAfter(u.at, end);
        const newest = c.updates[0];
        if (!newest || spent(newest)) continue;
        const updates = c.updates.filter(u => !spent(u));
        out.push(updates.length === c.updates.length ? c : { ...c, updates });
    }
    return out;
}

const WEEKDAY = /\b(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day\b/i;

/** The game's local weekday ("Wednesday"), or null. Pacific time puts every NHL puck drop on its own calendar day. */
function gameWeekday(g: GameRef): string | null {
    if (!g.startUtc) return null;
    const d = new Date(g.startUtc);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/Los_Angeles' });
}

/** Is the card's newest update about this game (posted after the team's last game, or naming the opponent)? */
export function isForGame(card: NewsCard, g: GameRef): boolean {
    const newest = card.updates[0];
    if (!newest) return false;
    // A starter or lineup note that names another day ("will start in San Jose on Saturday") is about another game.
    const day = WEEKDAY.exec(newest.text)?.[0];
    const gameDay = gameWeekday(g);
    if (isGameSpecific(newest) && day && gameDay && day.toLowerCase() !== gameDay.toLowerCase()) return false;
    const prevEnd = g.prevEndUtc?.[card.team];
    if (!prevEnd) return true;
    if (postedAfter(newest.at, prevEnd)) return true;
    const opp = card.team === g.home ? g.away : g.home;
    const oppName = g.names?.[opp];
    const text = newest.text;
    return new RegExp(`\\b${opp}\\b`).test(text) || (!!oppName && text.toLowerCase().includes(oppName.toLowerCase()));
}

export interface NewsGroup {
    key: string;
    title: string;
    game: GameRef | null;
    cards: NewsCard[];
}

const RETURNING = /\b(will|expected to|set to|is going to|plans to|should) (play|return|dress|suit up|be in the lineup)\b|\breturn(s|ing)? (to|from) (the )?(lineup|action|ice)\b|\bactivated\b|\bcleared (to play|for)\b|\bback in the lineup\b/i;
const NOT_PLAYING = /\b(won't|will not|isn't expected to|is not expected to|unlikely to|not) (play|return|dress|be in the lineup)\b|\bwill miss\b|\bruled out\b|\bout (for|until|indefinitely)\b|\bno timeline\b/i;

export function classify(category: string | undefined, text: string): NewsKind {
    const c = (category ?? '').toLowerCase();
    if (c.includes('goalie')) return 'goalie';
    if (c.includes('injur') || c.includes('ir ') || c === 'ir') {
        return RETURNING.test(text) && !NOT_PLAYING.test(text) ? 'returning' : 'injury';
    }
    if (/line|scratch|lineup|recall|call.?up|send down|sent down|assign|waiv/.test(c)) return 'lineup';
    if (/sign|trade|contract|claim|release|retire/.test(c)) return 'transaction';
    if (RETURNING.test(text) && !NOT_PLAYING.test(text) && /\((upper|lower|foot|knee|hand|illness|undisclosed|[a-z-]+)\)/i.test(text)) return 'returning';
    return 'other';
}

export function matchesFilter(kind: NewsKind, f: NewsFilter): boolean {
    if (f === 'all') return true;
    if (f === 'goalies') return kind === 'goalie';
    if (f === 'injuries') return kind === 'injury' || kind === 'returning';
    return kind === 'lineup';
}

/** Cards per filter, for the chips. */
export function countByFilter(groups: Pick<NewsGroup, 'cards'>[]): Record<NewsFilter, number> {
    const cards = groups.flatMap(g => g.cards);
    const n = (f: NewsFilter) => cards.filter(c => matchesFilter(c.kind, f)).length;
    return { all: cards.length, goalies: n('goalies'), injuries: n('injuries'), lineups: n('lineups') };
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Build one card per player (per team), newest update first. */
export function buildCards(byTeam: Record<string, RawNewsItem[]>, validTeams?: Set<string>): NewsCard[] {
    const cards = new Map<string, NewsCard>();
    for (const [team, items] of Object.entries(byTeam ?? {})) {
        if (validTeams && !validTeams.has(team)) continue;
        for (const it of items ?? []) {
            if (!it || typeof it.player !== 'string' || typeof it.news !== 'string' || !it.news.trim()) continue;
            const key = `${team}:${norm(it.player)}`;
            const card = cards.get(key) ?? { id: key, player: it.player.trim(), team, updates: [], kind: 'other' as NewsKind };
            const upd: NewsUpdate = {
                text: it.news.trim(),
                category: it.category?.trim() || 'News',
                kind: classify(it.category, it.news),
                at: it.timestamp || it.date || '',
            };
            // Drop exact repeats (same text), keep distinct updates as a timeline.
            if (!card.updates.some(u => norm(u.text) === norm(upd.text))) card.updates.push(upd);
            cards.set(key, card);
        }
    }
    for (const c of cards.values()) {
        c.updates.sort((a, b) => b.at.localeCompare(a.at));
        c.kind = c.updates[0]?.kind ?? 'other';
    }
    return [...cards.values()].sort((a, b) => (b.updates[0]?.at ?? '').localeCompare(a.updates[0]?.at ?? ''));
}

/** Tonight's matchups first (both teams' cards), then the rest of the league. */
export function groupByGames(cards: NewsCard[], games: GameRef[]): NewsGroup[] {
    const used = new Set<string>();
    const groups: NewsGroup[] = [];
    const sorted = [...games].sort((a, b) => (a.startUtc ?? '').localeCompare(b.startUtc ?? '') || a.away.localeCompare(b.away));
    for (const g of sorted) {
        const list = cards.filter(c => !used.has(c.id) && (c.team === g.away || c.team === g.home) && isForGame(c, g));
        list.forEach(c => used.add(c.id));
        groups.push({ key: `game-${g.id}`, title: `${g.away} @ ${g.home}`, game: g, cards: list });
    }
    const rest = cards.filter(c => !used.has(c.id));
    if (rest.length) groups.push({ key: 'rest', title: games.length ? 'Rest of league' : 'Around the league', game: null, cards: rest });
    return groups;
}

export const KIND_LABEL: Record<NewsKind, string> = {
    goalie: 'Goalie',
    injury: 'Injury',
    returning: 'Returning',
    lineup: 'Lineup',
    transaction: 'Transaction',
    other: 'News',
};
