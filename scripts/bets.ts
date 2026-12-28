/*
 * The owner's tracked bets (private Vercel Blob; see lib/bets/store.ts).
 *
 *   npx tsx scripts/bets.ts add slip.json     # add, or replace the slip with the same id
 *   npx tsx scripts/bets.ts list
 *   npx tsx scripts/bets.ts remove <id>
 *
 * Needs BLOB_READ_WRITE_TOKEN: `vercel link --project axiom`, then
 * `vercel env pull .env.local` (gitignored). Keep slip files out of the repo: it is public.
 *
 * slip.json, as read off a book's screenshot (names and tricodes; ids are looked up):
 *   { "id": "1234", "placedAt": "2026-10-10T15:55:00-05:00", "stake": 5, "odds": 264, "toWin": 13.2, "legs": [
 *     { "game": "EDM@VAN", "date": "2026-10-10", "odds": -110, "kind": "player", "name": "Connor McDavid", "tri": "EDM", "stat": "assists", "side": "over", "line": 0.5 },
 *     { "game": "TOR@MTL", "date": "2026-10-10", "odds": -110, "kind": "moneyline", "tri": "TOR" } ] }
 * "date" is the Eastern slate date. "1+" is over 0.5. Other kinds: spread { tri, line }, total { side, line }.
 */
import fs from 'node:fs';
import { marketLabel, legName, money } from '../lib/bets/format';
import { updateSlips, readSlips } from '../lib/bets/store';
import type { Leg, PlayerStat, Slip } from '../lib/bets/types';
import { SEASON_ID } from '../lib/season';

const STATS: PlayerStat[] = ['assists', 'goals', 'points', 'shots', 'hits', 'blocks', 'saves'];

type RawLeg = Record<string, unknown>;

function check(ok: unknown, message: string): asserts ok {
    if (!ok) throw new Error(message);
}

const text = (o: RawLeg, k: string): string => {
    const v = o[k];
    check(typeof v === 'string' && v, `${k} must be text: ${JSON.stringify(o)}`);
    return v;
};
const num = (o: RawLeg, k: string): number => {
    const v = o[k];
    check(typeof v === 'number' && Number.isFinite(v), `${k} must be a number: ${JSON.stringify(o)}`);
    return v;
};
const price = (o: RawLeg): number => {
    const v = num(o, 'odds');
    check(Math.abs(v) >= 100, `odds must be American: ${v}`);
    return v;
};
const side = (o: RawLeg) => {
    const v = text(o, 'side');
    check(v === 'over' || v === 'under', `side must be over or under: ${v}`);
    return v;
};

async function nhl<T>(path: string): Promise<T> {
    const res = await fetch(`https://api-web.nhle.com/v1/${path}`, { headers: { 'User-Agent': 'pony-xg (bets)' } });
    check(res.ok, `NHL API ${res.status} for ${path}`);
    return (await res.json()) as T;
}

const plain = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().trim();

async function playerId(name: string, tri: string): Promise<number> {
    type Man = { id: number; firstName: { default: string }; lastName: { default: string } };
    const roster = await nhl<Record<string, Man[]>>(`roster/${tri}/${SEASON_ID}`);
    const hits = Object.values(roster).flat().filter(m => plain(`${m.firstName.default} ${m.lastName.default}`) === plain(name));
    check(hits.length === 1, `${hits.length} players named ${name} on ${tri}`);
    return hits[0].id;
}

async function resolveLeg(raw: RawLeg): Promise<Leg> {
    const date = text(raw, 'date');
    const [away, home] = text(raw, 'game').split('@');
    const { games } = await nhl<{ games: { id: number; awayTeam: { abbrev: string }; homeTeam: { abbrev: string } }[] }>(`score/${date}`);
    const game = games.find(g => g.awayTeam.abbrev === away && g.homeTeam.abbrev === home);
    check(game, `No ${away}@${home} on ${date}`);
    const base = { gameId: String(game.id), date, away, home, odds: price(raw) };
    const team = () => {
        const tri = text(raw, 'tri');
        check(tri === away || tri === home, `${tri} is not in ${away}@${home}`);
        return tri;
    };
    switch (raw.kind) {
        case 'player': {
            const stat = STATS.find(s => s === raw.stat);
            check(stat, `stat must be one of ${STATS.join(', ')}`);
            const name = text(raw, 'name');
            const tri = team();
            return { ...base, kind: 'player', playerId: await playerId(name, tri), name, tri, stat, side: side(raw), line: num(raw, 'line') };
        }
        case 'moneyline':
            return { ...base, kind: 'moneyline', tri: team() };
        case 'spread':
            return { ...base, kind: 'spread', tri: team(), line: num(raw, 'line') };
        case 'total':
            return { ...base, kind: 'total', side: side(raw), line: num(raw, 'line') };
        default:
            throw new Error(`Unknown kind: ${String(raw.kind)}`);
    }
}

async function resolveSlip(raw: RawLeg): Promise<Slip> {
    check(Array.isArray(raw.legs) && raw.legs.length, 'legs must be a list');
    const legs: Leg[] = [];
    for (const l of raw.legs as RawLeg[]) legs.push(await resolveLeg(l));
    return { id: text(raw, 'id'), placedAt: text(raw, 'placedAt'), stake: num(raw, 'stake'), odds: price(raw), toWin: num(raw, 'toWin'), legs };
}

const show = (s: Slip) =>
    [`${s.id}  ${money(s.stake)} to win ${money(s.toWin)}`, ...s.legs.map(l => `  ${l.date} ${l.away}@${l.home} (${l.gameId})  ${legName(l)} ${marketLabel(l)} ${l.odds}`)].join('\n');

async function main() {
    if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');
    const [cmd, arg] = process.argv.slice(2);
    if (cmd === 'add' && arg) {
        const slip = await resolveSlip(JSON.parse(fs.readFileSync(arg, 'utf8')) as RawLeg);
        await updateSlips(slips => [...slips.filter(s => s.id !== slip.id), slip]);
        console.log(show(slip));
    } else if (cmd === 'remove' && arg) {
        await updateSlips(slips => {
            check(slips.some(s => s.id === arg), `No slip ${arg}`);
            return slips.filter(s => s.id !== arg);
        });
        console.log(`Removed ${arg}`);
    } else if (cmd === 'list') {
        console.log((await readSlips()).slips.map(show).join('\n') || 'No slips');
    } else {
        throw new Error('Usage: bets.ts add <slip.json> | list | remove <id>');
    }
}

main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
});
