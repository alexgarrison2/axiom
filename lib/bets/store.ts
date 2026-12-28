import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import type { Slip } from './types';

/**
 * Private JSON files in one Vercel Blob store (pony-bets), never in this
 * public repo. A write names the copy it was made from, so two writers can
 * never overwrite each other.
 */
export async function readFile<T>(file: string): Promise<{ data: T | null; etag: string | null }> {
    const res = await get(file, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200) return { data: null, etag: null };
    return { data: (await new Response(res.stream).json()) as T, etag: strong(res.blob.etag) };
}

/** A compressed download carries a weak ETag (W/"…"), which ifMatch refuses; the hash inside is the file's own. */
const strong = (etag: string) => etag.replace(/^W\//, '');

/** Throws when the file is not the copy `etag` names (null: when there is a file at all). Returns the new ETag. */
export async function writeFile(file: string, data: unknown, etag: string | null): Promise<string> {
    const res = await put(file, JSON.stringify(data), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
    });
    return strong(res.etag);
}

const SLIPS = 'slips.json';

/** The tracked slips: scripts/bets.ts writes them, app/api/bets reads them. */
export const readSlips = async (): Promise<Slip[]> => (await readFile<Slip[]>(SLIPS)).data ?? [];

export async function updateSlips(change: (slips: Slip[]) => Slip[]): Promise<void> {
    const { data, etag } = await readFile<Slip[]>(SLIPS);
    try {
        await writeFile(SLIPS, change(data ?? []), etag);
    } catch (e) {
        if (e instanceof BlobPreconditionFailedError) throw new Error('The slips changed while saving; run it again.');
        throw e;
    }
}
