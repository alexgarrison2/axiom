import { unstable_cache } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, sessionValid } from '@/lib/bets/auth';
import { gradeSlip, isFinal, isLive, type Boxscore } from '@/lib/bets/grade';
import { readSlips } from '@/lib/bets/store';
import type { BetsPayload } from '@/lib/bets/types';

/**
 * The owner's slips with a leg on one slate day, graded against the live NHL
 * boxscores. Private: 401 without the owner's session, and never cached.
 *
 *   GET /api/bets?date=2026-12-28  →  BetsPayload
 */
const noStore = { 'Cache-Control': 'private, no-store' };
const DAY_MS = 86_400_000;
const HOT = 15;
const IDLE = 60;

// The page polls every 15s; two minutes between reads keeps the store inside its free quota.
const cachedSlips = unstable_cache(async () => (await readSlips()).slips, ['bet-slips'], { revalidate: 120 });

async function boxscore(id: string, date: string): Promise<Boxscore> {
    const settled = Date.now() - Date.parse(`${date}T00:00:00Z`) > 3 * DAY_MS;
    const res = await fetch(`https://api-web.nhle.com/v1/gamecenter/${id}/boxscore`, {
        next: { revalidate: settled ? 86_400 : 10 },
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'pony-xg (live scores)' },
    });
    if (!res.ok) throw new Error(`NHL API ${res.status} for ${id}`);
    return (await res.json()) as Boxscore;
}

export async function GET(request: NextRequest) {
    if (!sessionValid(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.json({ error: 'Log in' }, { status: 401, headers: noStore });
    const date = request.nextUrl.searchParams.get('date') ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400, headers: noStore });
    try {
        const slips = (await cachedSlips()).filter(s => s.legs.some(l => l.date === date));
        const games = new Map(slips.flatMap(s => s.legs).map(l => [l.gameId, l.date]));
        // One failed feed fails the request: the page keeps its last good numbers instead of dropping a leg back to pending.
        const boxes = new Map(await Promise.all([...games].map(async ([id, d]) => [id, await boxscore(id, d)] as const)));
        const soon = Date.now() + 10 * 60_000;
        const hot = [...boxes.values()].some(b => isLive(b) || (!isFinal(b) && Date.parse(b.startTimeUTC ?? '') < soon));
        const body: BetsPayload = { slips: slips.map(s => gradeSlip(s, boxes)), poll: hot ? HOT : IDLE };
        return NextResponse.json(body, { headers: noStore });
    } catch (e) {
        console.error('[bets]', e);
        return NextResponse.json({ error: 'Bets unavailable' }, { status: 502, headers: noStore });
    }
}
