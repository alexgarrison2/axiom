import { readFile, writeFile } from './store';

/**
 * What makes a 4-digit PIN safe. Wrong tries are counted in the store, so every
 * server shares the count, and a try is written down before the PIN is looked
 * at: a burst of parallel guesses all write from the same copy, one of them
 * wins, and the rest are turned away unread.
 */
interface Attempts {
    fails: number;
    until: number;
}

const FILE = 'login.json';
const NONE: Attempts = { fails: 0, until: 0 };
const MINUTE = 60_000;
const FREE_TRIES = 5;

/** Five wrong in a row lock login for 15 minutes; each miss after that doubles it, up to a day. */
export const lockMs = (fails: number) => (fails < FREE_TRIES ? 0 : Math.min(15 * MINUTE * 2 ** (fails - FREE_TRIES), 24 * 60 * MINUTE));

/** This server's memory of a lock, so a flood of guesses does not run up reads. Checked again after five minutes, in case it was lifted. */
let seen = { until: 0, recheck: 0 };
/** One try at a time per server, so a burst costs the store one read and one write. */
let busy = false;

/** Pay for one try. Throws when another try got in first or the store is down: the caller must then not check the PIN. */
export async function spendAttempt(now = Date.now()): Promise<{ lockedUntil: number } | { forgive: () => Promise<void> }> {
    if (now < seen.until && now < seen.recheck) return { lockedUntil: seen.until };
    if (busy) throw new Error('Another try is being checked');
    busy = true;
    try {
        const { data, etag } = await readFile<Attempts>(FILE);
        const { fails, until } = data ?? NONE;
        if (now < until) {
            seen = { until, recheck: now + 5 * MINUTE };
            return { lockedUntil: until };
        }
        const mine = await writeFile(FILE, { fails: fails + 1, until: now + lockMs(fails + 1) } satisfies Attempts, etag);
        return { forgive: async () => void (await writeFile(FILE, NONE, mine)) };
    } finally {
        busy = false;
    }
}

/** Lift a lock by hand (scripts/bets.ts unlock). */
export async function clearAttempts(): Promise<void> {
    await writeFile(FILE, NONE, (await readFile(FILE)).etag);
}
