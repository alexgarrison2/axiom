import { NextRequest, NextResponse } from 'next/server';
import { dayScores, isSettled } from '@/lib/matchup/scores-server';

/**
 * Live scores for one slate day: a trimmed proxy of the NHL
 * api-web /v1/score/{date} feed (same-origin, so the CSP stays 'self').
 * A day still being played is at most 15s old at the edge (and see dayScores);
 * nothing older is served while it refreshes, so a goal is not a poll late.
 *
 *   GET /api/scores?date=2026-09-30  →  { date, fetchedAt, games: LiveGame[] }
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(s: string | null): s is string {
    if (!s || !DATE_RE.test(s)) return false;
    const t = Date.parse(`${s}T00:00:00Z`);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

const DAY_MS = 86_400_000;
/** The home page's archive reaches back to 2005; the NHL schedule is out about a season ahead. */
const FIRST_DATE = '2005-10-01';
const MAX_AHEAD_DAYS = 400;

export async function GET(request: NextRequest) {
    const date = request.nextUrl.searchParams.get('date');
    if (!validDate(date)) {
        return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400 });
    }
    const ageDays = (Date.now() - Date.parse(`${date}T00:00:00Z`)) / DAY_MS;
    if (date < FIRST_DATE || ageDays < -MAX_AHEAD_DAYS) {
        return NextResponse.json({ error: 'date out of range' }, { status: 400, headers: { 'Cache-Control': 'public, s-maxage=86400' } });
    }
    const settled = isSettled(date);
    try {
        const games = await dayScores(date);
        return NextResponse.json(
            { date, fetchedAt: new Date().toISOString(), games },
            {
                headers: {
                    'Cache-Control': settled
                        ? 'public, max-age=3600, s-maxage=86400'
                        : 'public, max-age=10, s-maxage=15',
                },
            },
        );
    } catch {
        return NextResponse.json({ error: 'upstream unavailable' }, { status: 502 });
    }
}
