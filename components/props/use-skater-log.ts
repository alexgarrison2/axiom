'use client';

import * as React from 'react';
import type { SkaterLogRow } from './model';

const loads = new Map<string, Promise<SkaterLogRow[]>>();

function load(url: string): Promise<SkaterLogRow[]> {
    let hit = loads.get(url);
    if (!hit) {
        hit = fetch(url)
            .then(r => (r.ok ? (r.json() as Promise<{ games: SkaterLogRow[] }>) : Promise.reject(new Error(String(r.status)))))
            .then(d => d.games);
        loads.set(url, hit);
        // A failed load is not final: the next time his row opens it tries again.
        hit.catch(() => loads.delete(url));
    }
    return hit;
}

/**
 * Every game a skater has played since 2022-23, for his opened row; undefined while it loads, null when
 * it failed. `version` is the board's build, so a cached file never pairs with a newer board.
 */
export function useSkaterLog(id: number, version: string): SkaterLogRow[] | null | undefined {
    const url = `/data/skater_log/${id}.json?v=${encodeURIComponent(version)}`;
    const [got, setGot] = React.useState<{ url: string; rows: SkaterLogRow[] | null } | null>(null);
    React.useEffect(() => {
        let alive = true;
        const put = (rows: SkaterLogRow[] | null) => alive && setGot({ url, rows });
        load(url).then(put, () => put(null));
        return () => {
            alive = false;
        };
    }, [url]);
    return got?.url === url ? got.rows : undefined;
}
