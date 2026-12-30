import type { PickSummaries, Prediction, Side } from '@/types/prediction';
import { clashSafePair } from '@/components/ui/team-color';
import { blendNote, displayPair, pickForm } from '@/lib/matchup/edge';
import { isCoinFlip } from '@/lib/matchup/format';
import { waterfallFor } from '@/lib/matchup/waterfall';
import { cn } from '@/lib/utils';
import { SideHeads, SpineRow } from './Spine';

/** 1-2 word factor labels. */
const SHORT: Record<string, string> = {
    home_ice: 'Home ice',
    strength_5v5: '5v5',
    special_teams: 'PP / PK',
    goaltending: 'Goalies',
    rest: 'Rest',
    lineup: 'Lineups',
    lineup_goalie: 'Who plays',
    market: 'Market',
};

/** Points a full bar stands for when nothing on the sheet reaches them: a quiet game's bars stay short. */
const FULL = 8;
/** A factor worth less than half a point is no reason: it is named with the even ones. */
const NOTHING = 0.5;

/** How we have done picking this team to win (or to lose) lately, a dot per pick. */
function OurPicks({ picks, win }: { picks: boolean[]; win: boolean }) {
    if (!picks.length) return null;
    const { w, l } = pickForm(picks);
    return (
        <span className="mt-1 flex items-center gap-2 whitespace-nowrap text-micro text-fg-3">
            Picked to {win ? 'win' : 'lose'}
            <span aria-hidden="true" className="hidden gap-0.5 cq-md:flex">
                {picks.map((ok, i) => (
                    <span key={i} className={cn('h-1.5 w-1.5 rounded-full', ok ? 'bg-pos' : 'bg-neg')} />
                ))}
            </span>
            <b className="text-caption font-bold leading-none tabular-nums text-fg-1">
                {w}-{l}
            </b>
        </span>
    );
}

/**
 * Why the forecast leans: a row per factor, the most first, its bar reaching into the half of the team it helps
 * by the points of win probability it is worth. The side with more colour is the favourite.
 */
export function WhyThisPick({ p, picks }: { p: Prediction; picks?: PickSummaries | null }) {
    const w = waterfallFor(p);
    if (!w) return null;
    const colors = clashSafePair(p.away.team.triCode, p.home.team.triCode);
    // Rounded exactly like the win bar and the Odds tab (displayPair: 51.5 → CBJ 51, not 52).
    const pair = displayPair(100 - w.end, w.end)!;
    const fav: Side = pair.home >= pair.away ? 'home' : 'away';
    const full = Math.max(FULL, ...w.steps.map(s => Math.abs(s.delta)));
    const label = (s: { factor: string; label: string }) => SHORT[s.factor] ?? s.label;
    const moves = w.steps.filter(s => Math.abs(s.delta) >= NOTHING).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const even = w.steps.filter(s => Math.abs(s.delta) < NOTHING);

    return (
        <section aria-labelledby={`why-${p.id}`} className="flex flex-col gap-2">
            <h3 id={`why-${p.id}`} className="sr-only">
                {pair[fav] <= 50 ? 'Why: coin flip' : `Why: ${p[fav].team.triCode} ${pair[fav]}%`}
            </h3>
            <SideHeads p={p} colors={colors}>
                {side => {
                    if (isCoinFlip(p.home.winPct)) return null;
                    // The line is kept while the record loads, so nothing shifts when it comes.
                    if (!picks) return <span className="mt-1 text-micro">{'\u00a0'}</span>;
                    const record = picks[p[side].team.triCode]?.[side === fav ? 'pickedWin' : 'pickedLose'];
                    return record ? <OurPicks picks={record} win={side === fav} /> : null;
                }}
            </SideHeads>
            <ol>
                {moves.map(s => {
                    const by = Math.abs(s.delta);
                    const side: Side = s.delta > 0 ? 'home' : 'away';
                    const half = { text: `+${by.toFixed(1)}`, pct: (by / full) * 100 };
                    return (
                        <SpineRow
                            key={s.factor}
                            id={s.factor}
                            label={label(s)}
                            away={side === 'away' ? half : null}
                            home={side === 'home' ? half : null}
                            colors={colors}
                            edge={side}
                            about={[`${label(s)}: ${half.text} points of win probability toward the ${p[side].team.commonName}`, s.factor === 'market' ? blendNote(p) : null].filter(Boolean).join('. ')}
                        />
                    );
                })}
            </ol>
            {even.length ? (
                <p className="text-center text-micro text-fg-3" title={even.map(s => `${label(s)} ${s.delta > 0 ? p.home.team.triCode : p.away.team.triCode} +${Math.abs(s.delta).toFixed(1)}`).join('\n')}>
                    Even <span className="ml-1 uppercase tracking-chip text-fg-2">{even.map(label).join(' · ')}</span>
                </p>
            ) : null}
        </section>
    );
}

export default WhyThisPick;
