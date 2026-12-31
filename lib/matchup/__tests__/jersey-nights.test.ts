import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEAM_NAMES } from '../../../components/ui/team-color';
import { getPredictions } from '../../../utils/data';
import { validDate } from '../archive';
import { getArchiveSlate } from '../archive-server';
import { crestOn } from '../jersey-nights';
import nights from '../jersey-nights.json';

afterEach(() => vi.unstubAllGlobals());

describe('special-jersey nights', () => {
    it('swaps the crest on the night and back to the regular one after', () => {
        expect(crestOn('DAL', '2026-12-31')).toBe('/logos/nights/DAL-remix.webp');
        expect(crestOn('DAL', '2027-01-02')).toBe('/logos/DAL.svg');
        expect(crestOn('NYR', '2026-12-31')).toBe('/logos/NYR.svg');
        expect(crestOn('COL', '2026-12-31')).toBe('/logos/nights/COL-winter-classic.webp');
        expect(crestOn('COL', '2027-01-08')).toBe('/logos/nights/COL-remix.webp');
    });

    it('reaches the cards of other days, each team on its own', async () => {
        // Puck drop is the next day in UTC: the NHL's own game date decides.
        const games = [{ id: 1, gameDate: '2027-01-30', startTimeUTC: '2027-01-31T01:00:00Z', gameState: 'FUT', awayTeam: { abbrev: 'DAL' }, homeTeam: { abbrev: 'NYR' } }];
        vi.stubGlobal('fetch', async () => Response.json({ games }));
        const [g] = (await getArchiveSlate('2027-01-30', '2026-12-31')).games;
        expect([g.away.logoUrl, g.home.logoUrl]).toEqual(['/logos/nights/DAL-remix.webp', '/logos/NYR.svg']);
    });

    it('reaches every card of the slate', async () => {
        vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
        const preds = await getPredictions();
        expect(preds.flatMap(p => [p.away, p.home].map(s => s.team.logoUrl))).toEqual(preds.flatMap(p => [p.away, p.home].map(s => crestOn(s.team.triCode, p.date))));
    });

    it('lists real teams and dates, one look a night, and a crest file for each', () => {
        const seen = new Set<string>();
        for (const [look, teams] of Object.entries(nights)) {
            for (const [tri, dates] of Object.entries(teams)) {
                expect(TEAM_NAMES[tri], tri).toBeDefined();
                expect(fs.existsSync(path.join(process.cwd(), `public/logos/nights/${tri}-${look}.webp`)), `${tri}-${look}`).toBe(true);
                for (const d of dates) {
                    expect(validDate(d), `${tri} ${d}`).toBe(true);
                    expect(seen.has(`${tri} ${d}`), `${tri} ${d} twice`).toBe(false);
                    seen.add(`${tri} ${d}`);
                }
            }
        }
    });
});
