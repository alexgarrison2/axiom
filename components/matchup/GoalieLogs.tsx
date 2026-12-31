import type { Prediction, Side } from '@/types/prediction';
import { Starts } from '@/components/props/Starts';
import { TeamLogo } from '@/components/views/TeamLogo';
import { SEASON_START_YEAR } from '@/lib/season';
import { fmtSigned, fmtSv, goalieSeasonLine, gsaxHeadline, vsOppTone } from '@/lib/matchup/format';
import { cn } from '@/lib/utils';
import type { DetailsState } from './DetailsLoading';
import { GoalieGlyph } from './GoalieGlyph';
import { Heading } from './Heading';
import { GOALIE_TONE, goalieStatus } from './TeamSide';

const TONE = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-fg-1' };

function Goalie({ p, side, state }: { p: Prediction; side: Side; state: DetailsState }) {
    const s = p[side];
    const opp = p[side === 'home' ? 'away' : 'home'].team.triCode;
    const st = goalieStatus(s.goalieStatus);
    const line = goalieSeasonLine(s);
    const view = state.status === 'ready' ? state.data?.[side].goalies.find(g => g.starter) : undefined;
    const rating = view?.gsaxPerGame;
    const vs = s.vsOpp;
    const tone = vsOppTone(vs);
    return (
        <div data-goalie={side} className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-2.5">
                <TeamLogo tri={s.team.triCode} src={s.team.logoUrl} size={40} />
                {s.goalie ? (
                    <div className="min-w-0 flex-1">
                        <p className="flex items-baseline justify-between gap-2">
                            <span className={cn('min-w-0 truncate font-display text-title font-bold uppercase', GOALIE_TONE[st.tone])}>
                                <GoalieGlyph tone={st.tone} />
                                {s.goalie}
                            </span>
                            {rating == null ? null : (
                                <span className="shrink-0 text-micro text-fg-3" title={`Goals saved above expected per game${view?.gsaxSeason ? `, ${view.gsaxSeason}` : ''}`}>
                                    <b className={cn('text-caption font-bold tabular-nums', TONE[gsaxHeadline(rating, s.goalieCurGp).tone])}>{fmtSigned(rating)}</b> GSAx/GP
                                </span>
                            )}
                        </p>
                        <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-micro tabular-nums text-fg-3">
                            <span className="flex gap-2">
                                {st.label}
                                {line ? (
                                    <span className="flex gap-2 text-fg-2">
                                        <span>{line.record}</span>
                                        <span>{line.sv}</span>
                                        <span>{line.gaa}</span>
                                    </span>
                                ) : null}
                            </span>
                            {vs ? (
                                <span>
                                    v {opp} <span className={cn(tone === 'good' ? 'text-pos' : tone === 'poor' ? 'text-neg' : 'text-fg-2')}>{`${vs.record} ${fmtSv(vs.sv)}`}</span>
                                </span>
                            ) : null}
                        </p>
                    </div>
                ) : (
                    <p className="text-caption text-fg-3">Not announced</p>
                )}
            </div>
            {!s.goalie || state.status === 'error' ? null : !view ? (
                state.status === 'loading' ? (
                    <div aria-busy="true" className="h-[198px] animate-pulse rounded-control bg-surface-2" />
                ) : null
            ) : view.starts?.length ? (
                <Starts rows={view.starts} current={SEASON_START_YEAR} />
            ) : view.starts ? (
                <p className="text-caption text-fg-3">No NHL starts on record</p>
            ) : null}
        </div>
    );
}

/** Tonight's two starters, each with his last starts shot by shot. */
export function GoalieLogs({ p, state }: { p: Prediction; state: DetailsState }) {
    if (!p.away.goalie && !p.home.goalie) return null;
    return (
        <section aria-label="Goalies" className="flex flex-col gap-3">
            <Heading>Goalies</Heading>
            <div className="grid grid-cols-1 gap-x-10 gap-y-5 cq-xl:grid-cols-2">
                <Goalie p={p} side="away" state={state} />
                <Goalie p={p} side="home" state={state} />
            </div>
        </section>
    );
}

export default GoalieLogs;
