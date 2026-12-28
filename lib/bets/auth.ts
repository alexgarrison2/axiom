import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * One owner, one passcode (env OWNER_PASSCODE). Logging in sets a signed,
 * expiring, HttpOnly cookie; changing the passcode logs every device out.
 */
export const SESSION_COOKIE = 'pony_owner';
export const SESSION_SECONDS = 180 * 24 * 60 * 60;
/** Nothing throttles guesses, so a short passcode is refused outright. */
export const MIN_PASSCODE = 12;

const passcode = () => {
    const p = process.env.OWNER_PASSCODE ?? '';
    return p.length >= MIN_PASSCODE ? p : null;
};

const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const sign = (key: string, exp: string) => createHmac('sha256', key).update(`pony-owner:${exp}`).digest('base64url');

export const loginReady = () => passcode() !== null;

export function passcodeMatches(input: unknown): boolean {
    const p = passcode();
    return p !== null && typeof input === 'string' && same(input, p);
}

export function newSession(now = Date.now()): string {
    const p = passcode();
    if (!p) throw new Error('OWNER_PASSCODE is not set');
    const exp = String(Math.floor(now / 1000) + SESSION_SECONDS);
    return `${exp}.${sign(p, exp)}`;
}

export function sessionValid(token: string | undefined, now = Date.now()): boolean {
    const p = passcode();
    const [exp, sig, extra] = (token ?? '').split('.');
    if (!p || !exp || !sig || extra !== undefined || !/^\d+$/.test(exp)) return false;
    return same(sig, sign(p, exp)) && Number(exp) * 1000 > now;
}
