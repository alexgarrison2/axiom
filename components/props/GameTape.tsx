import * as React from 'react';
import { useWidth } from '@/components/team/schedule/use-width';
import { cn } from '@/lib/utils';
import { goalsIn, mean, seasonLabel, shortDate, tried, type Category, type Game, type Line } from './model';

const TOP = 20;
/** Tallest the stacks may get; a bigger game shrinks every puck alike. */
const PLOT = 152;
/** A puck's full height on a phone and on wider screens, and the fewest the plot has room for: goals and points come in ones and twos, so theirs are bigger. */
const FEW = { h: [26, 32], room: 3 };
const PUCK: Record<Category['key'], { h: number[]; room: number }> = { sog: { h: [17, 17], room: 6 }, g: { h: [20, 28], room: 4 }, pts: FEW, a: FEW, ppp: FEW };
/** The row of counts under the baseline. */
const COUNT_ROW = 20;
/** The lanes under the crests. A lane is at least `floor` tall in its own unit, so a quiet stretch looks quiet. */
const XG = { h: 24, floor: 0.5 };
const LANE_GAP = 10;

export interface GameTapeProps {
    /** Oldest first. */
    games: Game[];
    /** His last 20 whichever games are shown: they size the plot, so picking others moves nothing below it, and give his usual minutes. */
    usual: Game[];
    cat: Category;
    line: Line;
    /** Tonight as one more stack: the count pony xG projects. */
    tonight?: { opp: string; home: boolean; proj: number } | null;
    /** Games kept lit while a hit rate is picked; null = all. */
    lit?: ((g: Game, i: number) => boolean) | null;
    /** The game in the readout. */
    at: number | null;
    onAt: (i: number | null) => void;
    /** Stat line of a game, for its link's accessible name. */
    describe: (g: Game) => string;
}

/**
 * One column per game, newest at the right: a solid puck per shot (goal, point …)
 * and, on the same scale, a hollow one per try that did not count. The solid ones
 * light when the game cleared the line, which slides when another is picked; where
 * a stack mixes goals and assists each has its own colour. Underneath, his pony xG
 * and his ice time; his projection for tonight, in magenta, closes the row.
 * Hover or a sideways scrub reads a game above the tape; a click (a second tap) opens it.
 */
export function GameTape({ games, usual, cat, line, tonight = null, lit = null, at, onAt, describe }: GameTapeProps) {
    const [ref, W] = useWidth<HTMLDivElement>();
    const touch = React.useRef(false);
    const armed = React.useRef<number | null>(null);

    const values = games.map(g => cat.value(g.r));
    const tries = games.map(g => tried(cat, g.r));
    const least = Math.max(cat.lines[cat.lines.length - 1].k, tonight?.proj ?? 0);
    const highest = (list: Game[]) => Math.max(least, ...list.map(g => cat.value(g.r) + tried(cat, g.r)));
    const phone = W < 480;
    const { h, room } = PUCK[cat.key];
    const full = h[phone ? 0 : 1];
    const plot = Math.min(PLOT, full * Math.max(room, highest(usual)));
    const step = Math.min(full, plot / highest(games));

    const gutter = phone ? 32 : 40;
    const n = games.length;
    const nowW = phone ? 20 : 40;
    const nowCrest = phone ? 26 : 44;
    const end = W - (tonight ? nowCrest + (phone ? 6 : 20) : 0);
    // Never below nothing: a page being resized can hand it a sliver for a frame.
    const col = Math.max(1, Math.min(52, (end - gutter) / Math.max(usual.length, 10)));
    // The newest game sits against tonight.
    const x0 = end - col * n;
    const cx = (i: number) => x0 + col * (i + 0.5);
    const nowX = W - nowCrest / 2;
    const puck = Math.min(28, Math.max(9, col * (phone ? 0.8 : 0.74)));
    const crest = Math.min(30, col - (phone ? 0.5 : 4));
    const rx = Math.min(3, step / 4);

    const base = TOP + plot;
    // The line runs in the gap under the k-th puck: a solid puck above it cashes the over.
    const yLine = base - (line.k - 1) * step;
    // A projection is not a whole count, so it is read against the number itself: 3.1 stands under 3.5.
    // For one or more there is no such number to draw.
    const mark = line.k > 1 ? line.k - 0.5 : null;
    const footTop = base + COUNT_ROW + 4;
    const awayY = footTop + crest + 11;
    const scoring = cat.key !== 'a' && cat.key !== 'ppp';
    const xgTop = awayY + 10;
    const iceTop = xgTop + (scoring ? XG.h + LANE_GAP : 0);
    const iceH = phone ? 36 : 56;
    const H = iceTop + 2 * iceH + LANE_GAP;
    const xgMax = Math.max(XG.floor, ...games.map(g => g.xg ?? 0));

    const hits = values.filter(v => v >= line.k).length;
    /** Where each season on the tape starts. */
    const seasons = games.flatMap((g, i) => (i && games[i - 1].ago === g.ago ? [] : [i]));
    const named = seasons.length > 1 || (n > 0 && games[0].ago > 0);

    const pick = (e: React.PointerEvent) => {
        const x = e.clientX - e.currentTarget.getBoundingClientRect().left - x0;
        const i = Math.floor(x / col);
        onAt(i >= 0 && i < n ? i : null);
    };

    return (
        // Sideways drags scrub the games; vertical swipes still scroll the page.
        <div
            ref={ref}
            role="group"
            aria-label={`${n} games, ${cat.stat} ${line.label}: ${hits} of ${n} over`}
            className="relative touch-pan-y"
            onPointerDown={e => {
                touch.current = e.pointerType !== 'mouse';
                armed.current = at;
                pick(e);
            }}
            onPointerMove={e => (e.pointerType === 'mouse' || e.buttons) && pick(e)}
            onPointerLeave={e => e.pointerType === 'mouse' && onAt(null)}
            onPointerCancel={() => onAt(null)}
        >
            {W ? (
                <>
                    <svg width="100%" height={H} aria-hidden="true" className="block select-none overflow-visible tabular-nums">
                        {at != null ? <rect x={cx(at) - col / 2} y={0} width={col} height={H} rx={4} className="fill-fg-1" fillOpacity={0.07} /> : null}
                        {named
                            ? seasons.map((from, s) => (
                                  <React.Fragment key={games[from].ago}>
                                      {from ? <line x1={x0 + from * col} x2={x0 + from * col} y1={0} y2={H} className="stroke-line-strong" /> : null}
                                      {((seasons[s + 1] ?? n) - from) * col >= 34 ? (
                                          <text x={x0 + from * col + 4} y={11} className={cn('text-micro font-medium', games[from].ago ? 'fill-fg-3' : 'fill-fg-1')}>
                                              {seasonLabel(games[from].r[0])}
                                          </text>
                                      ) : null}
                                  </React.Fragment>
                              ))
                            : null}

                        {games.map((g, i) => {
                            const v = values[i];
                            const hit = v >= line.k;
                            const goals = goalsIn(cat, g);
                            const shown = lit && !lit(g, i) ? 0.2 : at != null && at !== i ? 0.55 : 1;
                            return (
                                // Games that stay when others are picked slide to their new place.
                                <g key={g.r[0]} style={{ opacity: shown, transform: `translateX(${cx(i)}px)` }} className="transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none">
                                    <g className="form-grow" style={{ animationDelay: `${i * 14}ms` }}>
                                        {Array.from({ length: v }, (_, c) => (
                                            <rect
                                                key={c}
                                                x={-puck / 2}
                                                y={base - (c + 1) * step + 1}
                                                width={puck}
                                                height={step - 2}
                                                rx={rx}
                                                fillOpacity={goals != null && !hit ? 0.4 : 1}
                                                className={cn(
                                                    'transition-[fill,fill-opacity] duration-200 ease-out motion-reduce:transition-none',
                                                    goals != null && c >= goals ? 'fill-[var(--assist)]' : hit || goals != null ? 'fill-brand' : 'fill-[var(--mute)]',
                                                )}
                                            />
                                        ))}
                                        {Array.from({ length: tries[i] }, (_, c) => (
                                            <rect key={`t${c}`} x={0.5 - puck / 2} y={base - (v + c + 1) * step + 1.5} width={puck - 1} height={step - 3} rx={rx} className="fill-none stroke-fg-3" strokeOpacity={0.55} />
                                        ))}
                                        {goals != null && step >= 14
                                            ? Array.from({ length: v }, (_, c) => (
                                                  <text key={`l${c}`} y={base - (c + 0.5) * step + 4.5} textAnchor="middle" className={cn('text-micro font-bold', hit ? 'fill-bg' : 'fill-fg-1')}>
                                                      {c < goals ? 'G' : 'A'}
                                                  </text>
                                              ))
                                            : null}
                                    </g>
                                    <text y={base + 15} textAnchor="middle" className={cn('text-micro', hit ? 'fill-brand font-bold' : 'fill-fg-3')}>
                                        {v}
                                    </text>
                                    <image href={`/logos/${g.r[1]}.svg`} x={-crest / 2} y={footTop} width={crest} height={crest} />
                                    {g.r[2] ? null : (
                                        <text y={awayY} textAnchor="middle" className="fill-fg-3 text-micro">
                                            @
                                        </text>
                                    )}
                                    {scoring && g.xg ? <rect x={-puck * 0.36} y={xgTop + XG.h - (g.xg / xgMax) * XG.h} width={puck * 0.72} height={(g.xg / xgMax) * XG.h} rx={1} className="form-grow fill-model/80" /> : null}
                                </g>
                            );
                        })}

                        {scoring ? (
                            <text y={xgTop + XG.h} className="fill-model text-micro font-medium">
                                xG
                            </text>
                        ) : null}
                        {[
                            { label: 'TOI', floor: 3, minutes: (g: Game) => g.r[3] },
                            { label: 'PP', floor: 2, minutes: (g: Game) => g.pp },
                        ].map(({ label, floor, minutes }, k) => (
                            <Terrain
                                key={label}
                                label={label}
                                y={iceTop + k * (iceH + LANE_GAP)}
                                h={iceH}
                                level={mean(usual.map(minutes))}
                                floor={floor}
                                values={games.map(minutes)}
                                cx={cx}
                                flat={puck * 0.3}
                                from={gutter - 2}
                                to={end}
                                lit={at != null ? (_, i) => i === at : lit && ((_, i) => lit(games[i], i))}
                            />
                        ))}

                        {tonight ? (
                            <g>
                                <text x={nowX} textAnchor="middle" style={{ transform: `translateY(${base - Math.max(tonight.proj, mark ?? 0) * step - 7}px)` }} className="fill-model text-micro font-medium uppercase transition-transform duration-200 ease-out motion-reduce:transition-none">
                                    Proj
                                </text>
                                <g className="form-grow" style={{ animationDelay: `${n * 14 + 60}ms` }}>
                                    {Array.from({ length: Math.ceil(tonight.proj) }, (_, c) => {
                                        const h = Math.max(1.5, Math.min(1, tonight.proj - c) * step - 2);
                                        return <rect key={c} x={nowX - nowW / 2} y={base - c * step - 1 - h} width={nowW} height={h} rx={Math.min(rx, h / 2)} className="fill-model" />;
                                    })}
                                </g>
                                {mark != null ? (
                                    <g className="transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `translateY(${base - mark * step}px)` }}>
                                        <line x1={nowX - nowW / 2 - 3} x2={nowX + nowW / 2 + 3} y1={0} y2={0} strokeWidth={4.5} className="stroke-[var(--surface-2)]" />
                                        <line x1={nowX - nowW / 2 - 3} x2={nowX + nowW / 2 + 3} y1={0} y2={0} strokeWidth={1.5} className="stroke-fg-1" />
                                    </g>
                                ) : null}
                                <text x={nowX} y={base + 15} textAnchor="middle" className="fill-model text-micro font-bold">
                                    {tonight.proj.toFixed(cat.key === 'sog' ? 1 : 2).replace(/^0(?=\.)/, '')}
                                </text>
                                <image href={`/logos/${tonight.opp}.svg`} x={nowX - nowCrest / 2} y={footTop} width={nowCrest} height={nowCrest} />
                                <text x={nowX} y={footTop + nowCrest + 12} textAnchor="middle" className="fill-fg-2 text-micro font-medium">
                                    {tonight.home ? '' : '@'}
                                    {phone ? '' : tonight.opp}
                                </text>
                            </g>
                        ) : null}

                        <g className="transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `translateY(${yLine}px)` }}>
                            <line x1={gutter - 2} x2={end} y1={0} y2={0} pathLength={1} className="form-draw stroke-fg-1" strokeWidth={1.5} />
                            <text x={0} y={4} className="fill-fg-1 text-micro font-semibold uppercase">
                                {line.k === 1 ? '1+' : line.label}
                            </text>
                        </g>
                    </svg>

                    {/* A link per game, covering its column: the keyboard and screen-reader way in. */}
                    {games.map((g, i) => {
                        const place = { left: x0 + i * col, width: col };
                        const name = `${shortDate(g.r[0])} ${g.r[2] ? 'vs' : 'at'} ${g.r[1]}: ${describe(g)}`;
                        return g.r[10] ? (
                            <a
                                key={g.r[0]}
                                href={`/games/${g.r[10]}`}
                                aria-label={name}
                                draggable={false}
                                className="absolute inset-y-0 rounded-chip focus-visible:outline-offset-[-2px]"
                                style={place}
                                onFocus={e => e.currentTarget.matches(':focus-visible') && onAt(i)}
                                onBlur={() => !touch.current && onAt(null)}
                                onClick={e => {
                                    if (touch.current && armed.current !== i) e.preventDefault();
                                }}
                            />
                        ) : (
                            <span key={g.r[0]} className="absolute inset-y-0" style={place}>
                                <span className="sr-only">{name}</span>
                            </span>
                        );
                    })}
                </>
            ) : (
                <div style={{ height: H }} aria-hidden="true" />
            )}
        </div>
    );
}

interface TerrainProps {
    label: string;
    y: number;
    h: number;
    /** His usual minutes: the level line, named at its left end like the prop line above. */
    level: number | null;
    /** Minutes off his usual that fill half the lane, unless a game went further. */
    floor: number;
    values: (number | null | undefined)[];
    cx: (i: number) => number;
    /** Half the width of the flat top each game gets. */
    flat: number;
    from: number;
    to: number;
    lit: ((v: number | null | undefined, i: number) => boolean) | null;
}

/** Ice time as ground: a level line at his usual minutes, lit hills where he played more, hollows where he played less. */
function Terrain({ label, y, h, level, floor, values, cx, flat, from, to, lit }: TerrainProps) {
    const mid = h / 2;
    const spread = Math.max(floor, ...values.map(v => (v == null || level == null ? 0 : Math.abs(v - level))));
    const tops = level == null ? [] : values.flatMap((v, i) => (v == null ? [] : [{ i, x: cx(i), y: mid - ((v - level) / spread) * (mid - 2) }]));
    const ridge = tops.map(t => `${t.x - flat},${t.y} ${t.x + flat},${t.y}`).join(' ');
    const half = (over: boolean) =>
        tops.length ? (
            // Each half shows only its own side of the level.
            <svg y={over ? -2 : mid} width="100%" height={mid + 2} overflow="hidden">
                <g transform={`translate(0 ${over ? 2 : -mid})`}>
                    <polygon points={`${tops[0].x - flat},${mid} ${ridge} ${tops[tops.length - 1].x + flat},${mid}`} className={over ? 'fill-fg-1' : 'fill-[var(--mute)]'} fillOpacity={over ? 0.35 : 0.55} />
                    <polyline points={ridge} strokeWidth={1.75} strokeLinejoin="round" className={cn('fill-none', over ? 'stroke-fg-1' : 'stroke-fg-3')} />
                </g>
            </svg>
        ) : null;
    return (
        <g transform={`translate(0 ${y})`}>
            <g className="transition-opacity duration-150" style={{ opacity: lit ? 0.45 : 1 }}>
                {half(false)}
                {half(true)}
            </g>
            {lit ? tops.filter(t => lit(values[t.i], t.i)).map(t => <line key={t.i} x1={t.x - flat} x2={t.x + flat} y1={t.y} y2={t.y} strokeWidth={2.5} strokeLinecap="round" className="stroke-fg-1" />) : null}
            {level != null ? <line x1={from} x2={to} y1={mid} y2={mid} className="stroke-fg-1" strokeOpacity={0.45} /> : null}
            <text y={mid - 8} className="fill-fg-3 text-micro font-medium">
                {label}
            </text>
            {level != null ? (
                <text y={mid + 5} className="fill-fg-1 text-micro">
                    {level.toFixed(1)}
                </text>
            ) : null}
        </g>
    );
}
