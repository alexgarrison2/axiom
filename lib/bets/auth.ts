import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * One owner, one PIN (env OWNER_PASSCODE, 4 characters or more). Logging in
 * sets a signed, expiring, HttpOnly cookie; changing the PIN logs every device
 * out. Guesses are limited by ./attempts.
 */
export const SESSION_COOKIE = 'pony_owner';
export const SESSION_SECONDS = 180 * 24 * 60 * 60;

const pin = () => {
    const p = process.env.OWNER_PASSCODE?.trim() ?? '';
    return p.length >= 4 ? p : null;
};

/** There are only 10,000 PINs, so a cookie signed with one could be forged by trying them all: the key also needs the store's secret. */
const signingKey = () => {
    const p = pin();
    const secret = process.env.BLOB_READ_WRITE_TOKEN;
    return p && secret ? createHmac('sha256', secret).update(`pony-owner-key:${p}`).digest() : null;
};

const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const sign = (key: Buffer, exp: string) => createHmac('sha256', key).update(`pony-owner:${exp}`).digest('base64url');

export const loginReady = () => signingKey() !== null;
/** Digits only: phones can show the number pad. */
export const pinIsNumeric = () => /^\d+$/.test(pin() ?? '');

/** Only after spendAttempt() has allowed the try. */
export function pinMatches(input: string): boolean {
    const p = pin();
    return p !== null && same(input.trim(), p);
}

export function newSession(now = Date.now()): string {
    const key = signingKey();
    if (!key) throw new Error('OWNER_PASSCODE or BLOB_READ_WRITE_TOKEN is not set');
    const exp = String(Math.floor(now / 1000) + SESSION_SECONDS);
    return `${exp}.${sign(key, exp)}`;
}

export function sessionValid(token: string | undefined, now = Date.now()): boolean {
    const key = signingKey();
    const [exp, sig, extra] = (token ?? '').split('.');
    if (!key || !exp || !sig || extra !== undefined || !/^\d+$/.test(exp)) return false;
    return same(sig, sign(key, exp)) && Number(exp) * 1000 > now;
}
