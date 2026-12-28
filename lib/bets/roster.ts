export const plain = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().trim();

const parts = (s: string) => {
    const [first, ...last] = plain(s).split(/\s+/);
    return { first, last: last.join(' ') };
};

/**
 * The players on a roster that a printed name fits. Books write "W. Smith" and
 * "William Smith" for the NHL's Will Smith, so one first name may start the
 * other; a name that is spelled the same goes first.
 */
export function findPlayers<T extends { name: string }>(printed: string, roster: T[]): T[] {
    const same = roster.filter(m => plain(m.name) === plain(printed));
    if (same.length) return same;
    const { first, last } = parts(printed);
    return roster.filter(m => {
        const his = parts(m.name);
        return his.last === last && (his.first.startsWith(first) || first.startsWith(his.first));
    });
}
