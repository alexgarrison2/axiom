import fs from 'node:fs';
import path from 'node:path';
import { fromLog, likeTonight, seasonStart, type LikeTonight, type LikeTonightDoc, type PropsDoc, type SkaterLogRow } from '@/components/props/model';
import { readPublicJson } from '@/components/views/read-data';
import { dataCacheHeaders } from '@/lib/http-cache';

// Every slate skater's games like tonight's, for the /props board. Built once per deploy from the files
// the opened row fetches, with the rule behind its own button, so board and row always agree.
export const dynamic = 'force-static';

function gamesOf(id: number): SkaterLogRow[] {
    try {
        return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'skater_log', `${id}.json`), 'utf8')).games;
    } catch {
        return [];
    }
}

export function GET() {
    const doc = readPublicJson('props.json') as PropsDoc | null;
    const players: Record<string, LikeTonight> = {};
    if (doc) {
        const current = seasonStart(doc.slate_date);
        const games = new Map(doc.games.map(g => [g.id, g]));
        for (const p of doc.players) {
            const game = p.game != null && games.get(p.game);
            if (game) players[p.id] = likeTonight(p, game, fromLog(gamesOf(p.id), current));
        }
    }
    const out: LikeTonightDoc = { slate_date: doc?.slate_date ?? '', players };
    return Response.json(out, { headers: dataCacheHeaders(300, 3600) });
}
