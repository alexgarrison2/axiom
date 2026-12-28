import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The store in memory, with the real one's rule: a write must name the copy it replaces. */
const store = vi.hoisted(() => ({ files: new Map<string, { data: unknown; etag: string }>(), n: 0, calls: 0, down: false }));
vi.mock('./store', () => ({
    readSlips: async () => [],
    readFile: async (file: string) => {
        store.calls++;
        if (store.down) throw new Error('store down');
        return store.files.get(file) ?? { data: null, etag: null };
    },
    writeFile: async (file: string, data: unknown, etag: string | null) => {
        store.calls++;
        if ((store.files.get(file)?.etag ?? null) !== etag) throw new Error('precondition failed');
        store.files.set(file, { data, etag: String(++store.n) });
        return String(store.n);
    },
}));

const PIN = '4821';
const NOW = 1_800_000_000_000;

/** A fresh server: module memory is per instance. */
async function server() {
    vi.resetModules();
    const { POST } = await import('../../app/api/bets/session/route');
    return (pin: unknown) => POST(new NextRequest('http://localhost/api/bets/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }));
}

beforeEach(() => {
    store.files.clear();
    store.calls = 0;
    store.down = false;
    vi.useFakeTimers({ now: NOW });
    vi.stubEnv('OWNER_PASSCODE', PIN);
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'store-secret');
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('logging in', () => {
    it('sets the session on the right PIN and forgets earlier misses', async () => {
        const login = await server();
        for (let i = 0; i < 4; i++) expect((await login('0000')).status).toBe(401);
        const ok = await login(PIN);
        expect(ok.status).toBe(200);
        expect(ok.headers.get('set-cookie')).toMatch(/pony_owner=[^;]+;.*HttpOnly/i);
        for (let i = 0; i < 4; i++) expect((await login('0000')).status).toBe(401);
        expect((await login(PIN)).status).toBe(200);
    });

    it('locks after five misses, for every server, even for the right PIN', async () => {
        const login = await server();
        for (let i = 0; i < 5; i++) expect((await login('0000')).status).toBe(401);
        const locked = await login(PIN);
        expect(locked.status).toBe(429);
        expect(await locked.json()).toEqual({ error: 'Too many tries. Wait 15 min' });
        expect((await (await server())(PIN)).status).toBe(429);
        vi.setSystemTime(NOW + 15 * 60_000 + 1);
        // One more miss doubles the wait.
        expect((await login('0000')).status).toBe(401);
        expect(await (await login(PIN)).json()).toEqual({ error: 'Too many tries. Wait 30 min' });
        vi.setSystemTime(NOW + 46 * 60_000);
        expect((await login(PIN)).status).toBe(200);
    });

    it('answers one of a burst of parallel guesses, however many servers take it', async () => {
        const servers = [await server(), await server(), await server(), await server()];
        const codes = (await Promise.all(Array.from({ length: 200 }, (_, i) => servers[i % 4](String(1000 + i))))).map(r => r.status);
        expect(codes.filter(c => c === 401)).toHaveLength(1);
        expect(codes.filter(c => c === 503)).toHaveLength(199);
        // One read and one write per server, not two hundred.
        expect(store.calls).toBe(8);
    });

    it('checks nothing when the try cannot be counted', async () => {
        store.down = true;
        expect((await (await server())(PIN)).status).toBe(503);
    });

    it('waits at most a day', async () => {
        const { lockMs } = await import('./attempts');
        expect([1, 4, 5, 6, 7, 40].map(n => lockMs(n) / 60_000)).toEqual([0, 0, 15, 30, 60, 1440]);
    });
});

describe('the session', () => {
    it('accepts only its own unexpired signature', async () => {
        const { SESSION_SECONDS, newSession, sessionValid } = await import('./auth');
        const token = newSession(NOW);
        const [exp, sig] = token.split('.');
        expect(sessionValid(token, NOW)).toBe(true);
        expect(sessionValid(token, NOW + SESSION_SECONDS * 1000 + 1000)).toBe(false);
        for (const bad of [`${Number(exp) + 1}.${sig}`, `${token}.x`, exp, '', undefined]) expect(sessionValid(bad, NOW)).toBe(false);
        vi.stubEnv('OWNER_PASSCODE', '9999');
        expect(sessionValid(token, NOW)).toBe(false);
    });

    it('cannot be signed by someone who only knows the PIN', async () => {
        const { newSession, sessionValid } = await import('./auth');
        vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'a guess');
        const forged = newSession(NOW);
        vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'store-secret');
        expect(sessionValid(forged, NOW)).toBe(false);
    });

    it('stays shut until a PIN of four or more is set', async () => {
        const { loginReady } = await import('./auth');
        for (const p of ['', '123']) {
            vi.stubEnv('OWNER_PASSCODE', p);
            expect(loginReady()).toBe(false);
        }
        vi.stubEnv('OWNER_PASSCODE', PIN);
        expect(loginReady()).toBe(true);
    });

    it('is required for the bets', async () => {
        const { GET } = await import('../../app/api/bets/route');
        const res = await GET(new NextRequest('http://localhost/api/bets?date=2026-12-28'));
        expect(res.status).toBe(401);
        expect(res.headers.get('cache-control')).toBe('private, no-store');
    });
});
