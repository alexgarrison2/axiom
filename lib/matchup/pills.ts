/** The situational chips on a matchup card: the playoff series, and each team's rest. */
import type { Prediction, Side } from '../../types/prediction';

/** A situational chip on a collapsed card. */
export interface CardChip {
    /** 1-2 short uppercase words, e.g. "B2B" or "NYI 3-1". */
    label: string;
    /** Screen-reader / tooltip wording. */
    title: string;
    /** Glossary id the chip opens (/methodology#term-<id>); series chips have none. */
    term?: string;
}

/** The playoff series score: the only chip about the game itself (card header). */
export function seriesChip(p: Prediction, series?: { away: number; home: number } | null): CardChip | null {
    if (!series) return null;
    const a = p.away.team.triCode;
    const h = p.home.team.triCode;
    const lead = series.away === series.home ? null : series.away > series.home ? a : h;
    const hi = Math.max(series.away, series.home);
    const lo = Math.min(series.away, series.home);
    return lead ? { label: `${lead} ${hi}-${lo}`, title: `Series: ${lead} leads ${hi}-${lo}` } : { label: `Tied ${hi}-${lo}`, title: `Series tied ${hi}-${lo}` };
}

/**
 * At most one fatigue chip per team, shown under that team's crest, by
 * priority: back-to-back, 3 games in 4 nights, then a long road trip (away,
 * game 4+).
 */
export function teamChip(p: Prediction, side: Side): CardChip | null {
    const s = p[side];
    const tri = s.team.triCode;
    if (s.isB2b) return { label: 'B2B', title: `Back-to-back: ${tri} played yesterday`, term: 'b2b' };
    if ((s.gamesInLast4 ?? 0) >= 3) return { label: '3in4', title: `${tri}: third game in four nights`, term: 'rest' };
    const trip = side === 'away' ? (s.roadTripGameN ?? 0) : 0;
    if (trip >= 4) return { label: `Trip G${trip}`, title: `${tri}: game ${trip} of a road trip`, term: 'rest' };
    return null;
}
