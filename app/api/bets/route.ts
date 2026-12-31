import { NextRequest, NextResponse } from 'next/server';
import { trimGame } from '@/lib/matchup/scores-server';
import { SESSION_COOKIE, sessionValid } from '@/lib/bets/auth';
import { Facts, isFinal, isLive, needsPlays, type Boxscore, type Play } from '@/lib/bets/facts';
import { legDates } from '@/lib/bets/format';
import { gradeSlip } from '@/lib/bets/grade';
import { likeliest } from '@/lib/bets/order';
import { readSlips } from '@/lib/bets/store';
import type { BetsPayload, Slip } from '@/lib/bets/types';

/**
 * The owner's slips with a leg on one slate day, graded against the live NHL
 * boxscores (and play-by-play, for period and scorer bets). Private: 401
 * without the owner's session, and never cached.
 *
 *   GET /api/bets?date=2026-12-28  →  BetsPayload
 */
const noStore = { 'Cache-Control': 'private, no-store' };
const DAY_MS = 86_400_000;
const HOT = 15;
const IDLE = 60;

/*
 * Next's data cache answers with its last copy and refreshes behind it, which
 * would leave every poll one poll behind. So a live game is read from the NHL
 * each time (one viewer, a handful of games), and the slips, whose store has a
 * free quota, are kept here for two minutes.
 */
let kept: { at: number; slips: Slip[] } | null = null;
async function recentSlips(): Promise<Slip[]> {
    if (!kept || Date.now() - kept.at > 120_000) kept = { at: Date.now(), slips: await readSlips() };
    return kept.slips;
}

async function gamecenter<T>(id: string, date: string, feed: 'boxscore' | 'play-by-play'): Promise<T> {
    const settled = Date.now() - Date.parse(`${date}T00:00:00Z`) > 3 * DAY_MS;
    const res = await fetch(`https://api-web.nhle.com/v1/gamecenter/${id}/${feed}`, {
        ...(settled ? { next: { revalidate: 86_400 } } : { cache: 'no-store' }),
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'pony-xg (live scores)' },
    });
    if (!res.ok) throw new Error(`NHL API ${res.status} for ${id} ${feed}`);
    return (await res.json()) as T;
}

export async function GET(request: NextRequest) {
    if (!sessionValid(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.json({ error: 'Log in' }, { status: 401, headers: noStore });
    const date = request.nextUrl.searchParams.get('date') ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400, headers: noStore });
    try {
        const slips = (await recentSlips()).filter(s => s.legs.some(l => legDates(l).includes(date)));
        const legs = slips.flatMap(s => s.legs);
        const detailed = new Set(legs.filter(needsPlays).flatMap(l => l.games.map(g => g.gameId)));
        const games = new Map(legs.flatMap(l => l.games).map(g => [g.gameId, g.date]));
        // One failed feed fails the request: the page keeps its last good numbers instead of dropping a leg back to pending.
        const facts = new Map(
            await Promise.all(
                [...games].map(async ([id, d]) => {
                    const box = await gamecenter<Boxscore>(id, d, 'boxscore');
                    const started = isLive(box) || isFinal(box);
                    const plays = started && detailed.has(id) ? (await gamecenter<{ plays?: Play[] }>(id, d, 'play-by-play')).plays : undefined;
                    return [id, new Facts({ box, plays })] as const;
                }),
            ),
        );
        const soon = Date.now() + 10 * 60_000;
        const hot = [...facts.values()].some(({ feed: { box } }) => isLive(box) || (!isFinal(box) && Date.parse(box.startTimeUTC ?? '') < soon));
        const clocks = Object.fromEntries([...facts].flatMap(([id, f]) => { const g = trimGame(f.feed.box); return g ? [[id, g]] : []; }));
        const body: BetsPayload = { slips: likeliest(slips.map(s => gradeSlip(s, facts)), clocks), games: clocks, poll: hot ? HOT : IDLE };
        return NextResponse.json(body, { headers: noStore });
    } catch (e) {
        console.error('[bets]', e);
        return NextResponse.json({ error: 'Bets unavailable' }, { status: 502, headers: noStore });
    }
}
