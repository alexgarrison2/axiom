/** [date, opponent, home, shots faced, goals allowed, goals saved above expected, game id, minutes, another goalie came in]. */
export type GoalieStart = [string, string, number, number, number, number, number, number?, number?];

/** Appearances of 30 minutes or more count as starts where only the minutes are known. */
export const START_SECONDS = 1800;

/**
 * A start by Rob Vollman's measure: a quality one saves .903, or .885 on 20 shots or fewer; a bad one
 * (his "really bad start") under .850. Null in between.
 */
export function gradeStart(shots: number, saves: number): 'quality' | 'bad' | null {
    const pct = shots ? saves / shots : 1;
    if (pct >= 0.903 || (shots <= 20 && pct >= 0.885)) return 'quality';
    return pct < 0.85 ? 'bad' : null;
}
