/*
 * The owner's tracked bets (private Vercel Blob; see lib/bets/store.ts).
 *
 *   npx tsx scripts/bets.ts add slips.json             # one slip or a list; replaces any slip with the same id
 *   npx tsx scripts/bets.ts check slips.json           # the same reading and checks, saving nothing
 *   npx tsx scripts/bets.ts list
 *   npx tsx scripts/bets.ts remove <id>
 *   npx tsx scripts/bets.ts settle <id> <leg> won|lost|push|void|auto     # by hand; legs count from 1
 *   npx tsx scripts/bets.ts unlock                     # lift a lockout after too many wrong PINs
 *
 * Needs BLOB_READ_WRITE_TOKEN: `vercel link --project axiom`, then
 * `vercel env pull .env.local` (gitignored). Keep slip files out of the repo: it is public.
 *
 * A slip, as read off the book's screenshot. Tricodes are the NHL's (SJS, LAK), "date" is the Eastern
 * slate date, prices are American (24.00 is 2300), and player and game ids are looked up. A name may be as
 * the book prints it (W. Smith) when one player on that team fits:
 *   { "id": "1234", "placedAt": "2026-10-10T15:55:00-05:00", "date": "2026-10-10", "stake": 5, "odds": 264, "toWin": 13.2, "legs": [
 *     { "kind": "player", "name": "Connor McDavid", "tri": "EDM", "stat": "assists", "side": "over", "line": 0.5, "odds": -110 },
 *     { "kind": "moneyline", "tri": "TOR", "odds": -110 } ] }
 * "allAction": true on a slip, beside its stake, refunds all of it when one leg's player does not play (boosted specials).
 * A leg has no "odds" when the slip shows none. Any leg may set "label" (its market text) and "result".
 *
 * Leg kinds. "per" is regulation, p1, p2, p3 or ot; leave it out for the whole game. "side" is over, under,
 * exactly, odd or even; "1+" is over 0.5, "4+" over 3.5. "stat" is goals (anytime scorer: a player over 0.5),
 * assists, points, shots, hits, blocks, saves, goalsAgainst, giveaways, takeaways, pim, plusMinus, toi, ppGoals,
 * ppPoints, shGoals, attempts, faceoffs or penalties, or a list of them, added up.
 *   player      name + tri (or players: [{ name, tri }], added up across games), stat, side, line, per, until (minutes)
 *   matchup     players against: [{ name, tri }], stat; "line" is the margin needed (0: a tie pushes)
 *   moneyline   tri, per; tieLoses: true for a 3-way price
 *   spread      tri, line (-1.5), per
 *   draw        tri (either team), per (regulation unless given)
 *   margin      tri, line: wins by exactly that many
 *   total       tri (either team), side, line, stat (goals), per, until
 *   teamTotal   tri, side, line, stat (goals), per
 *   slateTotal  side, line, stat (goals): every game of the day; team: "away" or "home" for only those teams
 *   goal        tri (either team), nth (1, 2 … or "last"), scorer or team (or neither: "no goal"), within: tri for a team's own nth goal, per
 *   race        tri (either team), to, team (or none: "neither"), per
 *   event       tri (either team), event (overtime, shootout, emptyNetGoal, fight), yes: true or false
 *   any         legs: [...]: wins when one of them does ("A or B to score")
 *   manual      text, date: anything else (futures, other sports); settle it by hand
 * "Each" specials and correct scores are several legs of one slip.
 */
import fs from 'node:fs';
import { clearAttempts } from '../lib/bets/attempts';
import { decimal, legDates, legName, marketLabel, money } from '../lib/bets/format';
import { findPlayers, plain } from '../lib/bets/roster';
import { readSlips, updateSlips } from '../lib/bets/store';
import { BOX_STATS, EVENTS, PERIODS, PLAY_STATS, type GameRef, type Leg, type Result, type Slip, type Stat, type Who } from '../lib/bets/types';
import { SEASON_ID } from '../lib/season';

type Raw = Record<string, unknown>;

const STATS: readonly Stat[] = [...BOX_STATS, ...PLAY_STATS];
const SIDES = ['over', 'under', 'exactly', 'odd', 'even'] as const;
const RESULTS: readonly Result[] = ['won', 'lost', 'push', 'void'];

function check(ok: unknown, message: string): asserts ok {
    if (!ok) throw new Error(message);
}

/* ── Reading fields ─────────────────────────────────────────────────────── */

const SLIP_FIELDS = ['id', 'placedAt', 'date', 'stake', 'odds', 'toWin', 'allAction', 'legs'];
const LEG_FIELDS =
    'kind date odds label result name tri players against stat side line per until tieLoses nth scorer team within to event yes legs text'.split(' ');

/** A misspelt or misplaced field would be dropped without a word, and the bet tracked wrong. */
function known(o: Raw, fields: string[]) {
    const stray = Object.keys(o).filter(k => !fields.includes(k));
    check(!stray.length, `${stray.join(', ')} does not belong in ${JSON.stringify(o)}`);
}

const at = (o: Raw, k: string) => `${k} in ${JSON.stringify(o)}`;

function text(o: Raw, k: string): string {
    const v = o[k];
    check(typeof v === 'string' && v, `Text expected: ${at(o, k)}`);
    return v;
}

function num(o: Raw, k: string, fallback?: number): number {
    const v = o[k] ?? fallback;
    check(typeof v === 'number' && Number.isFinite(v), `Number expected: ${at(o, k)}`);
    return v;
}

function oneOf<T extends string>(o: Raw, k: string, from: readonly T[], fallback?: T): T {
    const v = from.find(x => x === (o[k] ?? fallback));
    check(v, `One of ${from.join(', ')} expected: ${at(o, k)}`);
    return v;
}

function list(o: Raw, k: string): Raw[] {
    const v = o[k];
    check(Array.isArray(v) && v.length, `List expected: ${at(o, k)}`);
    return v as Raw[];
}

function price(o: Raw): number {
    const v = num(o, 'odds');
    check(Math.abs(v) >= 100, `American price expected: ${at(o, 'odds')}`);
    return v;
}

function stats(o: Raw, fallback?: Stat): Stat[] {
    const names = Array.isArray(o.stat) ? (o.stat as unknown[]) : [o.stat ?? fallback];
    return names.map(stat => oneOf({ ...o, stat }, 'stat', STATS));
}

/* ── Looking things up at the NHL ───────────────────────────────────────── */

const cache = new Map<string, unknown>();

async function nhl<T>(path: string): Promise<T> {
    if (!cache.has(path)) {
        // At most two requests a second.
        if (cache.size) await new Promise(r => setTimeout(r, 500));
        const res = await fetch(`https://api-web.nhle.com/v1/${path}`, { headers: { 'User-Agent': 'pony-xg (bets)' } });
        check(res.ok, `NHL API ${res.status} for ${path}`);
        cache.set(path, await res.json());
    }
    return cache.get(path) as T;
}

async function slate(date: string): Promise<GameRef[]> {
    check(/^\d{4}-\d{2}-\d{2}$/.test(date), `Date expected: ${date}`);
    const { games } = await nhl<{ games: { id: number; awayTeam: { abbrev: string }; homeTeam: { abbrev: string } }[] }>(`score/${date}`);
    return games.map(g => ({ gameId: String(g.id), date, away: g.awayTeam.abbrev, home: g.homeTeam.abbrev }));
}

async function gameOf(tri: string, date: string): Promise<GameRef> {
    const game = (await slate(date)).find(g => g.away === tri || g.home === tri);
    check(game, `${tri} does not play on ${date}`);
    return game;
}

async function player(name: string, tri: string): Promise<{ playerId: number; name: string }> {
    type Man = { id: number; firstName: { default: string }; lastName: { default: string } };
    const roster = Object.values(await nhl<Record<string, Man[]>>(`roster/${tri}/${SEASON_ID}`))
        .flat()
        .map(m => ({ playerId: m.id, name: `${m.firstName.default} ${m.lastName.default}` }));
    const hits = findPlayers(name, roster);
    const last = plain(name).split(' ').at(-1)!;
    const near = roster.filter(m => plain(m.name).endsWith(last)).map(m => m.name);
    check(hits.length === 1, `${hits.length} players named ${name} on ${tri}${near.length ? ` (did the book mean ${near.join(' or ')}?)` : ''}`);
    return hits[0];
}

/* ── Legs ───────────────────────────────────────────────────────────────── */

const unique = (games: GameRef[]) => [...new Map(games.map(g => [g.gameId, g])).values()];

async function resolveLeg(raw: Raw, slipDate: unknown): Promise<Leg> {
    known(raw, LEG_FIELDS);
    const date = typeof raw.date === 'string' ? raw.date : typeof slipDate === 'string' ? slipDate : '';
    const kind = text(raw, 'kind');
    const per = raw.per == null ? undefined : oneOf(raw, 'per', PERIODS);
    const base = {
        ...(raw.odds == null ? {} : { odds: price(raw) }),
        ...(raw.label == null ? {} : { label: text(raw, 'label') }),
        ...(raw.result == null ? {} : { result: oneOf(raw, 'result', RESULTS) }),
    };
    const until = raw.until == null ? {} : { until: num(raw, 'until') };
    check(raw.until == null || per === 'p1' || per === 'p2' || per === 'p3', `"until" needs a period: ${JSON.stringify(raw)}`);

    const people = async (from: Raw[]) => {
        const games: GameRef[] = [];
        const whos: Who[] = [];
        for (const p of from) {
            const tri = text(p, 'tri');
            const game = await gameOf(tri, date);
            games.push(game);
            whos.push({ gameId: game.gameId, tri, ...(await player(text(p, 'name'), tri)) });
        }
        return { games, whos };
    };
    const count = (games: GameRef[], leg: Omit<Leg & { kind: 'count' }, 'kind' | 'games'>): Leg => {
        const whole = leg.stats.find(s => s === 'toi' || s === 'plusMinus');
        check(!whole || !leg.per || leg.per === 'game', `${whole} is only known for the whole game: ${JSON.stringify(raw)}`);
        return { ...base, kind: 'count', games: unique(games), ...leg, ...(per ? { per } : {}), ...until };
    };
    /** `tri` against the other team in its game. */
    const margin = async (side: 'over' | 'exactly', line: number, period = per): Promise<Leg> => {
        const tri = text(raw, 'tri');
        const game = await gameOf(tri, date);
        const other = tri === game.home ? game.away : game.home;
        const leg = count([game], { of: [{ gameId: game.gameId, tri }], minus: [{ gameId: game.gameId, tri: other }], stats: ['goals'], side, line });
        return period ? ({ ...leg, per: period } as Leg) : leg;
    };
    const ref = async () => {
        const game = await gameOf(text(raw, 'tri'), date);
        const team = (tri: string): Who => {
            check(tri === game.away || tri === game.home, `${tri} is not in ${game.away} @ ${game.home}`);
            return { gameId: game.gameId, tri };
        };
        return { game, team };
    };
    const numbers = () => {
        const side = oneOf(raw, 'side', SIDES);
        return { side, line: side === 'odd' || side === 'even' ? 0 : num(raw, 'line') };
    };

    switch (kind) {
        case 'player': {
            const { games, whos } = await people(raw.players ? list(raw, 'players') : [raw]);
            return count(games, { of: whos, stats: stats(raw), ...numbers() });
        }
        case 'matchup': {
            const a = await people(raw.players ? list(raw, 'players') : [raw]);
            const b = await people(list(raw, 'against'));
            return count([...a.games, ...b.games], { of: a.whos, minus: b.whos, stats: stats(raw), side: 'over', line: num(raw, 'line', 0) });
        }
        case 'moneyline':
            return margin('over', raw.tieLoses === true ? 0.5 : 0);
        case 'spread':
            return margin('over', -num(raw, 'line'));
        case 'margin':
            return margin('exactly', num(raw, 'line'));
        case 'draw':
            return margin('exactly', 0, per ?? 'regulation');
        case 'total': {
            const { game, team } = await ref();
            return count([game], { of: [team(game.away), team(game.home)], stats: stats(raw, 'goals'), ...numbers() });
        }
        case 'teamTotal': {
            const { game, team } = await ref();
            return count([game], { of: [team(text(raw, 'tri'))], stats: stats(raw, 'goals'), ...numbers() });
        }
        case 'slateTotal': {
            const games = await slate(date);
            check(games.length, `No games on ${date}`);
            const ends = raw.team == null ? (['away', 'home'] as const) : [oneOf(raw, 'team', ['away', 'home'] as const)];
            const leg = count(games, { of: games.flatMap(g => ends.map(end => ({ gameId: g.gameId, tri: g[end] }))), stats: stats(raw, 'goals'), ...numbers() });
            // Its name is only "11 games", so the market has to say which teams.
            return raw.team == null || leg.label ? leg : { ...leg, label: `${ends[0] === 'away' ? 'Away' : 'Home'} teams ${marketLabel(leg)}` };
        }
        case 'goal': {
            const { game, team } = await ref();
            const nth = raw.nth === 'last' ? 'last' : num(raw, 'nth', 1);
            check(nth === 'last' || (Number.isInteger(nth) && nth > 0), `nth must be 1, 2 … or "last": ${JSON.stringify(raw)}`);
            // A scorer plays for the leg's own "tri".
            const who = raw.scorer != null ? { ...team(text(raw, 'tri')), ...(await player(text(raw, 'scorer'), text(raw, 'tri'))) } : raw.team != null ? team(text(raw, 'team')) : null;
            return { ...base, kind: 'goal', games: [game], nth, who, ...(raw.within == null ? {} : { within: team(text(raw, 'within')).tri }), ...(per ? { per } : {}) };
        }
        case 'race': {
            const { game, team } = await ref();
            return { ...base, kind: 'race', games: [game], to: num(raw, 'to'), who: raw.team != null ? team(text(raw, 'team')) : null, ...(per ? { per } : {}) };
        }
        case 'event': {
            const { game } = await ref();
            check(typeof raw.yes === 'boolean', `yes must be true or false: ${JSON.stringify(raw)}`);
            return { ...base, kind: 'event', games: [game], event: oneOf(raw, 'event', EVENTS), yes: raw.yes };
        }
        case 'any': {
            const legs: Leg[] = [];
            for (const l of list(raw, 'legs')) legs.push(await resolveLeg(l, date));
            return { ...base, kind: 'any', games: unique(legs.flatMap(l => l.games)), legs };
        }
        case 'manual':
            check(date, `A manual leg needs a date: ${JSON.stringify(raw)}`);
            return { ...base, kind: 'manual', games: [], text: text(raw, 'text'), date };
        default:
            throw new Error(`Unknown kind: ${kind}`);
    }
}

async function resolveSlip(raw: Raw): Promise<Slip> {
    known(raw, SLIP_FIELDS);
    check(/T.+(Z|[+-]\d\d:\d\d)$/.test(text(raw, 'placedAt')) && Date.parse(text(raw, 'placedAt')), `Time with an offset expected: ${at(raw, 'placedAt')}`);
    const legs: Leg[] = [];
    for (const l of list(raw, 'legs')) legs.push(await resolveLeg(l, raw.date));
    const slip: Slip = { id: text(raw, 'id'), placedAt: text(raw, 'placedAt'), stake: num(raw, 'stake'), odds: price(raw), toWin: num(raw, 'toWin'), ...(raw.allAction === true ? { allAction: true } : {}), legs };
    // A misread digit shows up here: the price, the stake and the win have to agree.
    const pays = slip.stake * (decimal(slip.odds) - 1);
    check(Math.abs(pays - slip.toWin) <= 0.02 + slip.stake * 0.01, `${slip.id}: ${money(slip.stake)} at ${slip.odds} wins ${money(pays)}, not ${money(slip.toWin)}`);
    if (legs.every(l => l.odds != null)) {
        const product = legs.reduce((d, l) => d * decimal(l.odds!), 1);
        if (Math.abs(product / decimal(slip.odds) - 1) > 0.02) console.warn(`${slip.id}: the leg prices multiply to ${product.toFixed(2)}, the slip pays ${decimal(slip.odds).toFixed(2)}. Fine for a boost or a same-game parlay; else check the legs.`);
    }
    return slip;
}

/* ── Commands ───────────────────────────────────────────────────────────── */

/** Everything a screenshot shows, to hold against it: the time placed is Central, as the owner's book prints it. */
const show = (s: Slip) =>
    [
        `${s.id}  placed ${new Date(s.placedAt).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'short', timeStyle: 'short' })}  ${money(s.stake)} at ${s.odds} to win ${money(s.toWin)}${s.allAction ? '  (all must play)' : ''}`,
        ...s.legs.map((l, i) =>
            [`  ${i + 1}. ${legName(l)} ${marketLabel(l)}`, l.odds, l.games.map(g => `${g.away}@${g.home}`).join(' '), [...new Set(legDates(l))].join(' '), l.result && `[${l.result}]`].filter(Boolean).join('  '),
        ),
    ].join('\n');

async function readFileSlips(file: string): Promise<Slip[]> {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Raw | Raw[];
    const slips: Slip[] = [];
    for (const s of Array.isArray(raw) ? raw : [raw]) slips.push(await resolveSlip(s));
    return slips;
}

async function main() {
    if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');
    const [cmd, arg, leg, result] = process.argv.slice(2);
    if ((cmd === 'add' || cmd === 'check') && arg) {
        const added = await readFileSlips(arg);
        if (cmd === 'add') await updateSlips(slips => [...slips.filter(s => !added.some(a => a.id === s.id)), ...added]);
        console.log(added.map(show).join('\n'));
        console.log(cmd === 'add' ? `Saved ${added.length}` : 'Checked only, nothing saved');
    } else if (cmd === 'remove' && arg) {
        await updateSlips(slips => {
            check(slips.some(s => s.id === arg), `No slip ${arg}`);
            return slips.filter(s => s.id !== arg);
        });
        console.log(`Removed ${arg}`);
    } else if (cmd === 'settle' && arg && leg && result) {
        const to = result === 'auto' ? undefined : oneOf({ result }, 'result', RESULTS);
        await updateSlips(slips => {
            const slip = slips.find(s => s.id === arg);
            check(slip?.legs[Number(leg) - 1], `No slip ${arg} with a leg ${leg}`);
            return slips.map(s => (s === slip ? { ...s, legs: s.legs.map((l, i) => (i === Number(leg) - 1 ? { ...l, result: to } : l)) } : s));
        });
        console.log(`${arg} leg ${leg}: ${result}`);
    } else if (cmd === 'list') {
        console.log((await readSlips()).map(show).join('\n') || 'No slips');
    } else if (cmd === 'unlock') {
        await clearAttempts();
        console.log('Unlocked (a server that has just seen the lock lets go within five minutes)');
    } else {
        throw new Error('Usage: bets.ts add|check <slips.json> | list | remove <id> | settle <id> <leg> won|lost|push|void|auto | unlock');
    }
}

main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
});
