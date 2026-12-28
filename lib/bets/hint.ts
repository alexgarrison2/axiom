/**
 * Readable twin of the session cookie. It proves nothing: it only tells the
 * browser that asking /api/bets is worth it, so other visitors never do.
 */
export const HINT_COOKIE = 'pony_owner_ui';

export const ownerHint = () => typeof document !== 'undefined' && document.cookie.split('; ').includes(`${HINT_COOKIE}=1`);
