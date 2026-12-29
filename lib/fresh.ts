import * as React from 'react';

/**
 * Data freshness for long-lived tabs. The site's data updates hourly, but a
 * phone keeps a tab alive for hours and resumes it without a reload, so a
 * page could keep showing last night's numbers. When a tab comes back after a
 * while, <FreshOnReturn> bumps this epoch and re-renders the page from the
 * server; client-side caches keyed by the epoch fetch their data again.
 */
let epoch = 0;
const subs = new Set<() => void>();

export const dataEpoch = () => epoch;

export function bumpDataEpoch(): void {
    epoch += 1;
    subs.forEach(f => f());
}

function subscribe(f: () => void) {
    subs.add(f);
    return () => {
        subs.delete(f);
    };
}

/**
 * A live list is put in order when its page opens and holds that order: a row
 * that trades places takes the reader with it. After this long without an
 * update the page was out of sight, and the next one may set the order again.
 */
export const REORDER_AFTER_MS = 30 * 60_000;

/** The current data epoch; changes when a stale tab is refreshed. */
export function useDataEpoch(): number {
    return React.useSyncExternalStore(subscribe, dataEpoch, () => 0);
}
