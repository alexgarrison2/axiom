import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import type { Slip } from './types';

/**
 * The slips live in one private Vercel Blob file (store pony-bets), never in
 * this public repo. scripts/bets.ts writes it; app/api/bets reads it.
 */
const FILE = 'slips.json';

export async function readSlips(): Promise<{ slips: Slip[]; etag: string | null }> {
    const res = await get(FILE, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200) return { slips: [], etag: null };
    // A compressed download carries a weak ETag (W/"…"), which ifMatch refuses; the hash inside is the file's own.
    return { slips: (await new Response(res.stream).json()) as Slip[], etag: res.blob.etag.replace(/^W\//, '') };
}

/** Read, change, write back; refuses to overwrite a copy that changed in between. */
export async function updateSlips(change: (slips: Slip[]) => Slip[]): Promise<void> {
    const { slips, etag } = await readSlips();
    try {
        await put(FILE, JSON.stringify(change(slips)), {
            access: 'private',
            contentType: 'application/json',
            addRandomSuffix: false,
            // A first write must not replace a file the read failed to see.
            ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
        });
    } catch (e) {
        if (e instanceof BlobPreconditionFailedError) throw new Error('The slips changed while saving; run it again.');
        throw e;
    }
}
