import type { Prediction, Side } from '@/types/prediction';
import type { GameImplication } from '@/utils/implications';
import { meetingsOf } from '@/lib/matchup/form';
import { onPriors } from '@/lib/matchup/edge';
import type { Phase } from '@/lib/matchup/lifecycle';
import { termHref } from '@/lib/matchup/glossary-links';
import { clashSafePair } from '@/components/ui/team-color';
import { TeamLogo } from '@/components/views/TeamLogo';
import type { DetailsState } from './DetailsLoading';
import { MEETINGS, Meetings, RecentGames } from './GameLogs';
import { GoalieLogs } from './GoalieLogs';
import { Heading } from './Heading';
import { MatchupPanel } from './MatchupPanel';
import { SIDES } from './Spine';
import { useMatchup } from './useMatchup';
import { WhyThisPick } from './WhyThisPick';

/**
 * The Preview tab: who wins tonight and why, in the order a reader asks. Why the forecast leans, the two teams
 * against each other, how each has been going, their past meetings, the goalies, and what the night is worth in
 * playoff odds. Away on the left and home on the right throughout, and where the two are weighed against each other
 * (Why, Matchup) their bars grow apart from one spine. Lines, prices, props and news keep their own tabs.
 */

const CONF_WORD: Record<string, string> = { A: 'High', B: 'Medium', C: 'Low' };

function Why({ p, phase, state }: { p: Prediction; phase: Phase; state: DetailsState }) {
    const conf = p.confidenceGrade ? (CONF_WORD[p.confidenceGrade] ?? p.confidenceGrade) : null;
    const details = state.status === 'ready' ? state.data : null;
    const tier = details?.tier;
    return (
        <section aria-label="Why" className="flex flex-col gap-3">
            <Heading
                aside={
                    conf ? (
                        <span title={p.confidenceNote ?? undefined}>
                            {tier ? (
                                <>
                                    {tier.range.replace(/\+?$/, '%$&')} picks{' '}
                                    <b className="font-bold tabular-nums text-fg-1">
                                        {tier.w}-{tier.l}
                                    </b>{' '}
                                    ·{' '}
                                </>
                            ) : null}
                            <a href={termHref('conf') ?? undefined} className="hover:text-fg-1">
                                Confidence <b className="font-bold text-fg-1">{conf}</b>
                            </a>
                            {onPriors(p) ? <span className="text-warn"> · Early season</span> : null}
                        </span>
                    ) : null
                }
            >
                Why
            </Heading>
            {p.breakdown.length ? <WhyThisPick p={p} picks={details?.picks} /> : phase === 'pre' ? <p className="label">No breakdown</p> : null}
        </section>
    );
}

const pct = (v: number) => `${v.toFixed(0)}%`;

/**
 * A team's playoff odds on one bar from out to in: where it stands now, what a loss tonight takes off (red) and what
 * a win adds (green), both in regulation. The wider the coloured stretch, the more the night is worth to it.
 */
function Stakes({ p, implication }: { p: Prediction; implication: GameImplication | null }) {
    if (!implication) return null;
    const { home_reg_win: homeWin, away_reg_win: awayWin } = implication.scenarios;
    const odds: Record<Side, { now: number | null; win: number | null; lose: number | null }> = {
        away: { now: implication.away_current_playoff_pct, win: awayWin.away_playoff_pct, lose: homeWin.away_playoff_pct },
        home: { now: implication.home_current_playoff_pct, win: homeWin.home_playoff_pct, lose: awayWin.home_playoff_pct },
    };
    const rows = SIDES.flatMap(side => {
        const { now, win, lose } = odds[side];
        // A team as good as in or out has nothing riding on tonight: only where it stands.
        return now == null ? [] : [{ side, now, swing: win != null && lose != null && now > 1 && now < 99 ? { win, lose } : null }];
    });
    if (!rows.some(r => r.swing)) return null;
    const colors = clashSafePair(p.away.team.triCode, p.home.team.triCode);
    return (
        <section aria-label="Playoff odds at stake" className="flex flex-col gap-3">
            <Heading>Playoff odds</Heading>
            <ul className="grid grid-cols-1 items-center gap-x-10 gap-y-5 cq-xl:grid-cols-2">
                {rows.map(({ side, now, swing }) => {
                    const tri = p[side].team.triCode;
                    const about = `${tri} playoff odds: ${pct(now)} now${swing ? `, ${pct(swing.lose)} with a loss, ${pct(swing.win)} with a win` : ''}`;
                    return (
                        <li key={side} data-odds={side} title={about} className="flex items-center gap-3">
                            <span className="sr-only">{about}</span>
                            <TeamLogo tri={tri} src={p[side].team.logoUrl} size={56} />
                            <span aria-hidden="true" className="flex min-w-0 flex-1 flex-col tabular-nums">
                                {/* Slid back by the share it is along, so it stands on its mark and never leaves the bar. */}
                                <b className="w-fit text-h2 font-bold leading-none text-fg-1" style={{ marginLeft: `${now}%`, transform: `translateX(-${now}%)` }}>
                                    {pct(now)}
                                </b>
                                <span className="relative mt-1.5 h-[18px]">
                                    <span className="absolute inset-x-0 top-1 h-2.5 rounded-full bg-fg-1/[0.08]" />
                                    <span className="bar-fill absolute inset-0">
                                        <span className="absolute left-0 top-1 h-2.5 rounded-l-full" style={{ width: `${Math.min(now, swing?.lose ?? now)}%`, background: colors[side] }} />
                                        {swing ? (
                                            <>
                                                <span data-swing="lose" className="absolute inset-y-0 rounded-l-[4px] bg-neg" style={{ right: `${100 - now}%`, width: `max(3px, ${Math.max(0, now - swing.lose)}%)` }} />
                                                <span data-swing="win" className="absolute inset-y-0 rounded-r-[4px] bg-pos" style={{ left: `${now}%`, width: `max(3px, ${Math.max(0, swing.win - now)}%)` }} />
                                            </>
                                        ) : null}
                                    </span>
                                    <span className="absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-fg-1" style={{ left: `${now}%` }} />
                                </span>
                                {/* There without a swing too, so the two bars stand level. */}
                                <span className="mt-1.5 grid h-3.5 whitespace-nowrap text-caption font-bold leading-none" style={{ gridTemplateColumns: `minmax(min-content, ${now}fr) minmax(min-content, ${100 - now}fr)` }}>
                                    {swing ? (
                                        <>
                                            <span className="pr-1.5 text-right text-neg">L {pct(swing.lose)}</span>
                                            <span className="pl-1.5 text-pos">W {pct(swing.win)}</span>
                                        </>
                                    ) : null}
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function PreviewPanel({ p, phase, state, implication }: { p: Prediction; phase: Phase; state: DetailsState; implication: GameImplication | null }) {
    const m = useMatchup(p, state);
    const details = state.status === 'ready' ? state.data : null;
    const season = m.sides.away.all;
    return (
        <div className="flex flex-col gap-7 pt-2">
            <Why p={p} phase={phase} state={state} />
            <MatchupPanel p={p} state={state} m={m} />
            <RecentGames p={p} m={m} outs={details && { away: details.away.injuries, home: details.home.injuries }} />
            {m.gamesFailed ? null : <Meetings p={p} rows={season && meetingsOf(season, p.home.team.triCode, details?.meetings ?? [], MEETINGS)} none={details ? 'No meetings on record' : 'Unavailable'} />}
            <GoalieLogs p={p} state={state} />
            <Stakes p={p} implication={implication} />
        </div>
    );
}

export default PreviewPanel;
