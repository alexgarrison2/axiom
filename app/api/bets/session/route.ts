import { NextRequest, NextResponse } from 'next/server';
import { spendAttempt } from '@/lib/bets/attempts';
import { SESSION_COOKIE, SESSION_SECONDS, loginReady, newSession, pinMatches } from '@/lib/bets/auth';
import { HINT_COOKIE } from '@/lib/bets/hint';

const base = { path: '/', sameSite: 'lax', secure: process.env.NODE_ENV === 'production' } as const;
const noStore = { 'Cache-Control': 'private, no-store' };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });

const wait = (ms: number) => {
    const min = Math.ceil(ms / 60_000);
    return min <= 90 ? `${min} min` : `${Math.ceil(min / 60)} hours`;
};

/** Log in: { pin } → session cookie. */
export async function POST(request: NextRequest) {
    if (!loginReady()) return fail('Login is not set up', 503);
    // A form on another site cannot send JSON without a CORS preflight, which this route never answers.
    if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('JSON only', 415);
    const body = (await request.json().catch(() => null)) as { pin?: unknown } | null;
    if (typeof body?.pin !== 'string' || !body.pin) return fail('Enter your PIN', 400);

    let attempt: Awaited<ReturnType<typeof spendAttempt>>;
    try {
        attempt = await spendAttempt();
    } catch (e) {
        // Not counted, so not checked either.
        console.error('[bets] login', e);
        return fail('Try again', 503);
    }
    if ('lockedUntil' in attempt) return fail(`Too many tries. Wait ${wait(attempt.lockedUntil - Date.now())}`, 429);
    if (!pinMatches(body.pin)) return fail('Wrong PIN', 401);
    await attempt.forgive().catch((e: unknown) => console.error('[bets] login', e));

    const res = NextResponse.json({ ok: true }, { headers: noStore });
    res.cookies.set(SESSION_COOKIE, newSession(), { ...base, httpOnly: true, maxAge: SESSION_SECONDS });
    res.cookies.set(HINT_COOKIE, '1', { ...base, maxAge: SESSION_SECONDS });
    return res;
}

/** Log out. */
export async function DELETE() {
    const res = NextResponse.json({ ok: true }, { headers: noStore });
    res.cookies.set(SESSION_COOKIE, '', { ...base, httpOnly: true, maxAge: 0 });
    res.cookies.set(HINT_COOKIE, '', { ...base, maxAge: 0 });
    return res;
}
