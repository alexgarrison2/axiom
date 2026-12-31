import 'server-only';
import nights from './jersey-nights.json';

/**
 * Special-jersey nights (Hometown Remix, Winter Classic): a game card shows the
 * crest a team wears that night by itself, and the regular one again after.
 * Server only, so the season's dates stay out of the home page's scripts.
 *
 * jersey-nights.json is look -> team -> NHL game dates, from the clubs' published
 * uniform schedules (sources: "nights" in public/logos/SOURCES.md). A new night
 * is one more date there; a new look also needs /logos/nights/{TRI}-{look}.webp.
 */
const NIGHTS: Record<string, Record<string, string[]>> = nights;

/** The crest file for a team's game on `date` (the NHL game date, YYYY-MM-DD). */
export function crestOn(tri: string, date: string): string {
    const look = Object.keys(NIGHTS).find(l => NIGHTS[l][tri]?.includes(date));
    return look ? `/logos/nights/${tri}-${look}.webp` : `/logos/${tri}.svg`;
}
