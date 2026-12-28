import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, SESSION_SECONDS, loginReady, newSession, passcodeMatches } from '@/lib/bets/auth';
import { HINT_COOKIE } from '@/lib/bets/hint';

const base = { path: '/', sameSite: 'lax', secure: process.env.NODE_ENV === 'production' } as const;
const noStore = { 'Cache-Control': 'private, no-store' };

/** Log in: { passcode } → session cookie. */
export async function POST(request: NextRequest) {
    if (!loginReady()) return NextResponse.json({ error: 'Login is not set up' }, { status: 503, headers: noStore });
    // A form on another site cannot send JSON without a CORS preflight, which this route never answers.
    if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'JSON only' }, { status: 415, headers: noStore });
    const body = (await request.json().catch(() => null)) as { passcode?: unknown } | null;
    if (!passcodeMatches(body?.passcode)) return NextResponse.json({ error: 'Wrong passcode' }, { status: 401, headers: noStore });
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
