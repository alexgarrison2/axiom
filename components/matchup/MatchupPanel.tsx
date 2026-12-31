import type { Prediction, Side } from '@/types/prediction';
import { FilterChip } from '@/components/ui/filter-chip';
import { Segmented } from '@/components/ui/segmented';
import { clashSafePair } from '@/components/ui/team-color';
import { CUR_TAG, fmtSigned } from '@/lib/matchup/format';
import { cn } from '@/lib/utils';
import { DUELS, REST_LABEL, STAT_BY_KEY, advantage, leagueRank, ordinal, percentile, rankPercentile, refKey, type LastKey, type RestBucket, type TeamStatKey } from '@/lib/matchup/matchup-stats';
import { Attack } from './Attack';
import type { DetailsState } from './DetailsLoading';
import { Heading } from './Heading';
import { SideHeads, SpineRow, type Half } from './Spine';
import type { Matchup } from './useMatchup';

/** Days off as the rest chip prints them. */
const REST_SHORT: Record<RestBucket, string> = { 0: 'B2B', 1: '1d', 2: '2d', 3: '3d+' };

/** A half with what it says in words, for the tooltip and the screen reader. */
interface Mark extends Half {
    about: string;
}

/** What a bar measures, then its number (or why it has none) and where that stands; only the first until it is known. */
const tell = (what: string, value: string | null, standing?: string) => [value ? `${what}: ${value}` : what, standing].filter(Boolean).join(', ');

/** A label with "xG" in its own capitals: the spine prints everything else uppercase. */
const label = (text: string) => {
    const [before, after] = text.split('xG');
    return after === undefined ? (
        text
    ) : (
        <>
            {before}
            <span className="normal-case">xG</span>
            {after}
        </>
    );
};

/**
 * The tape: away grows left, home grows right, from one spine of labels. Who is better overall, then each team's
 * attack into the other's defence. A bar is as long as the team ranks high in the league, and the better side of
 * every row is lit. The strip narrows each team to its own spot tonight; the recent games follow it.
 */
export function MatchupPanel({ p, state, m }: { p: Prediction; state: DetailsState; m: Matchup }) {
    const away = p.away.team.triCode;
    const home = p.home.team.triCode;
    const colors = clashSafePair(away, home);
    const { sides, league, failed, loading, spot, setSpot, last, setLast } = m;
    const details = state.status === 'ready' ? state.data : null;
    const anyStarter = !!(p.away.goalie || p.home.goalie);

    const stat = (side: Side, key: TeamStatKey): Mark => {
        const s = sides[side];
        const def = STAT_BY_KEY.get(key)!;
        const v = loading ? null : s.values[key];
        const ref = league?.ref[refKey(s.filter.location, s.filter.rest, last)]?.[key];
        const r = leagueRank(v, ref, def.higherBetter, s.own[key]);
        const text = v == null ? null : def.fmt(v);
        return {
            text,
            pct: percentile(v, ref, def.higherBetter, s.own[key]),
            rank: r?.rank ?? null,
            about: tell(`${p[side].team.triCode} ${def.name.charAt(0).toLowerCase()}${def.name.slice(1)}`, text ?? (loading ? null : 'no games'), r ? `${ordinal(r.rank)} of ${r.outOf}` : undefined),
        };
    };
    /** Said for a lineup or goalie without a number. */
    const missing = (why: string) => (state.status === 'loading' ? null : state.status === 'error' ? 'unavailable' : why);
    const lineup = (side: Side): Mark => {
        const g = details?.[side].grade ?? null;
        const text = g ? fmtSigned(g.value, 1) : null;
        return { text, pct: g ? rankPercentile(g.rank, g.outOf) : null, rank: g?.rank ?? null, about: tell(`${p[side].team.triCode} projected lineup`, text ?? missing('not posted'), g?.rank ? `${ordinal(g.rank)} of ${g.outOf}` : undefined) };
    };
    const goalie = (side: Side): Mark => {
        const g = details?.[side].goalies.find(x => x.starter);
        const text = g?.gsaxPerGame == null ? null : fmtSigned(g.gsaxPerGame);
        return {
            text,
            pct: g?.rank ? rankPercentile(g.rank.rank, g.rank.outOf) : null,
            rank: g?.rank?.rank ?? null,
            about: tell(g?.name ?? `${p[side].team.triCode} goalie`, text ? `${text} goals saved above expected per game` : missing('no rating'), g?.rank ? `${ordinal(g.rank.rank)} of ${g.rank.outOf} goalies` : undefined),
        };
    };
    const row = (id: string, name: React.ReactNode, a: Mark, h: Mark) => (
        <SpineRow key={id} id={id} label={name} away={a} home={h} colors={colors} edge={advantage(a.pct, h.pct)} about={`${a.about}\n${h.about}`} loading={loading} />
    );

    const rest = [sides.away.rest, sides.home.rest];
    const restText = rest[0] === rest[1] ? REST_SHORT[rest[0]] : `${REST_SHORT[rest[0]]}/${REST_SHORT[rest[1]]}`;
    const chip = 'px-2.5 tracking-chip md:text-micro cq-lg:px-3.5';

    return (
        <section aria-label="Matchup" aria-busy={loading || undefined} className="flex flex-col gap-3">
            <Heading>Matchup</Heading>
            <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Games counted, each team by its own spot tonight">
                <div className="flex items-center gap-1.5">
                    <Segmented
                        label="Games counted"
                        size="sm"
                        options={[
                            { value: 'all', label: CUR_TAG, ariaLabel: `${CUR_TAG} season` },
                            { value: '10', label: 'L10', ariaLabel: 'Last 10 games' },
                            { value: '5', label: 'L5', ariaLabel: 'Last 5 games' },
                        ]}
                        value={String(last) as 'all' | '10' | '5'}
                        onChange={v => setLast(v === 'all' ? 'all' : (Number(v) as LastKey))}
                        optionClassName="px-2.5 tracking-chip cq-md:px-2"
                    />
                    <FilterChip
                        selected={spot.venue && spot.rest && (spot.starter || !anyStarter)}
                        onSelectedChange={on => setSpot({ venue: on, rest: on, starter: on && anyStarter })}
                        className={chip}
                        title="Only games like tonight's: the same venue, the same rest, the same starter"
                    >
                        Like tonight
                    </FilterChip>
                </div>
                <div className="flex items-center gap-1.5">
                    <FilterChip selected={spot.venue} onSelectedChange={venue => setSpot(s => ({ ...s, venue }))} className={chip} title={`${away} on the road, ${home} at home`}>
                        Road/Home
                    </FilterChip>
                    <FilterChip
                        selected={spot.rest}
                        onSelectedChange={on => setSpot(s => ({ ...s, rest: on }))}
                        className={chip}
                        title={`Games on tonight's rest: ${away} ${REST_LABEL[rest[0]].toLowerCase()}, ${home} ${REST_LABEL[rest[1]].toLowerCase()}`}
                    >
                        Rest {restText}
                    </FilterChip>
                    <FilterChip
                        selected={spot.starter && anyStarter}
                        onSelectedChange={starter => setSpot(s => ({ ...s, starter }))}
                        disabled={!anyStarter}
                        className={cn(chip, 'disabled:cursor-not-allowed disabled:opacity-50')}
                        title={anyStarter ? `Games started by ${p.away.goalie ?? 'any goalie'} / ${p.home.goalie ?? 'any goalie'}` : 'No projected starters yet'}
                    >
                        Starter
                    </FilterChip>
                </div>
            </div>
            {failed ? (
                <p className="label py-4 text-center">Unavailable</p>
            ) : (
                <div>
                    <SideHeads p={p} colors={colors}>
                        {side => (
                            <span className="mt-1 text-micro tabular-nums text-fg-3" data-small-sample={!loading && sides[side].thin ? '' : undefined}>
                                {loading ? (
                                    '\u00a0'
                                ) : (
                                    <>
                                        <b className={cn('font-bold', sides[side].thin ? 'text-warn' : 'text-fg-1')}>{sides[side].gp} GP</b> {sides[side].record}
                                        {sides[side].pending ? (
                                            <span className="text-warn" title="Played, but not in these numbers yet: the game log updates after the nightly run.">
                                                {' '}
                                                +{sides[side].pending} pending
                                            </span>
                                        ) : null}
                                    </>
                                )}
                            </span>
                        )}
                    </SideHeads>
                    <ul className="pt-2">
                        {row('xgf_pct', label('5v5 xG %'), stat('away', 'xgf_pct'), stat('home', 'xgf_pct'))}
                        {row('lineup', 'Lineup', lineup('away'), lineup('home'))}
                        {row('goalie', 'Goalie', goalie('away'), goalie('home'))}
                    </ul>
                    <Attack by="away" p={p} colors={colors} />
                    <ul>{DUELS.map(d => row(d.attack, d.label === 'PP' ? 'PP / PK' : label(d.label), stat('away', d.attack), stat('home', d.defence)))}</ul>
                    <Attack by="home" p={p} colors={colors} />
                    <ul>{DUELS.map(d => row(d.defence, d.label === 'PP' ? 'PK / PP' : label(d.label), stat('away', d.defence), stat('home', d.attack)))}</ul>
                </div>
            )}
        </section>
    );
}

export default MatchupPanel;
