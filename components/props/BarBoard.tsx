import * as React from 'react';
import { cn } from '@/lib/utils';
import { CutMark, cutLabel } from './Cuts';
import { USAGE_FOR, barFor, edge, isWindow, pct, spotRate, toggleCut, usage, type Category, type Cut, type Game, type Line, type PropPlayer, type Spot, type UsageKey, type Window } from './model';

const COLS = 'grid grid-cols-[4.25rem_minmax(0,1fr)_2.5rem_2.75rem] items-center gap-x-2.5';
/** Where the line stands when it is an average rather than a percentage: past it is more than usual. */
const USUAL = 0.6;
/** Two decimals drop their leading zero (".07"), one keeps it ("0.3"). */
const show = (v: number, digits: number) => (digits > 1 ? v.toFixed(digits).replace(/^0(?=\.)/, '') : v.toFixed(digits));
const signed = (v: number, digits: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${show(Math.abs(v), digits)}`;
const none = <span className="font-normal text-fg-disabled">—</span>;

type Note = [label: string, value: string][];

/** Bars from zero with one named line down through them. `note` reads the pointed row's numbers in the heading's place. */
function Group({ title, line, at, note, children }: { title: React.ReactNode; line: React.ReactNode; at: number | null; note?: Note | null; children: React.ReactNode }) {
    return (
        <section className="min-w-0">
            <h3 className={cn(COLS, 'label relative h-7')}>
                <span className={cn('absolute inset-y-0 left-0 flex items-center gap-1.5 whitespace-nowrap', note && 'invisible')}>{title}</span>
                {at != null ? (
                    <span className={cn('relative col-start-2 h-full', note && 'invisible')}>
                        <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-fg-1" style={{ left: `clamp(3rem, ${at * 100}%, calc(100% - 2.5rem))` }}>
                            {line}
                        </span>
                    </span>
                ) : null}
                {note ? (
                    <span className="absolute inset-0 flex items-center gap-3 whitespace-nowrap tracking-chip" aria-hidden="true">
                        {note.map(([k, v]) => (
                            <span key={k}>
                                {k} <b className="text-caption font-semibold tracking-normal text-fg-1">{v}</b>
                            </span>
                        ))}
                    </span>
                ) : null}
            </h3>
            <ul>{children}</ul>
        </section>
    );
}

interface BarProps {
    label: React.ReactNode;
    /** How much of the track the value fills, 0-1. Null = no value. */
    fill: number | null;
    /** Where the group's line crosses the track, 0-1. */
    at: number | null;
    value: React.ReactNode;
    extra?: React.ReactNode;
    title: string;
    tone?: 'model';
    /** The track is the whole 100%. */
    share?: boolean;
    /** A thin sample. */
    thin?: boolean;
    loading?: boolean;
    pressed?: boolean;
    onPoint?: (on: boolean) => void;
    onPress?: () => void;
}

/** One measure: a bar as long as its number, lit once it reaches the line. */
function Bar({ label, fill, at, value, extra, title, tone, share, thin, loading, pressed, onPoint, onPress }: BarProps) {
    const Tag = onPress ? 'button' : 'div';
    return (
        <li>
            <Tag
                {...(onPress ? { type: 'button' as const, 'aria-pressed': !!pressed, onClick: onPress } : {})}
                title={title}
                onPointerEnter={onPoint && (e => e.pointerType === 'mouse' && onPoint(true))}
                onPointerLeave={onPoint && (e => e.pointerType === 'mouse' && onPoint(false))}
                className={cn(COLS, 'h-[26px] w-full rounded-chip text-left text-caption', onPress && 'hover:bg-fg-1/5 focus-visible:outline-offset-[-2px]', pressed && 'bg-fg-1/10')}
            >
                <span className={cn('truncate text-micro font-medium tracking-chip', label !== 'xG' && 'uppercase', tone === 'model' ? 'text-model' : 'text-fg-2')}>{label}</span>
                <span className="relative h-full" aria-hidden="true">
                    {share || loading ? <span className={cn('absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-chip bg-fg-1/5', loading && 'animate-pulse')} /> : null}
                    {fill != null && !loading ? (
                        <span
                            className={cn(
                                'bar-fill absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 transition-[clip-path,background-color] duration-200 ease-out motion-reduce:transition-none',
                                tone === 'model' ? 'bg-model' : at == null || Math.round(fill * 100) >= Math.round(at * 100) ? 'bg-brand' : 'bg-[var(--mute)]',
                                thin && 'opacity-50',
                            )}
                            style={{ clipPath: `inset(0 ${(100 - Math.min(1, fill) * 100).toFixed(2)}% 0 0 round 2px)` }}
                        />
                    ) : null}
                    {at != null ? <span className="absolute inset-y-0 w-[1.5px] -translate-x-1/2 bg-fg-1 shadow-[1px_0_0_var(--surface-2),-1px_0_0_var(--surface-2)] transition-[left] duration-200 ease-out motion-reduce:transition-none" style={{ left: `${at * 100}%` }} /> : null}
                </span>
                <span className={cn('text-right font-semibold', tone === 'model' ? 'text-model' : thin ? 'text-fg-2' : 'text-fg-1')}>{value}</span>
                <span className="text-right text-micro text-fg-3">{extra}</span>
            </Tag>
        </li>
    );
}

/** Pointing at (or tapping) a row reads its numbers in the heading. */
function useReading() {
    const [pin, setPin] = React.useState<string | null>(null);
    const [point, setPoint] = React.useState<string | null>(null);
    return {
        read: point ?? pin,
        row: (id: string) => ({
            pressed: pin === id,
            onPoint: (on: boolean) => setPoint(on ? id : null),
            onPress: () => setPin(pin === id ? null : id),
        }),
    };
}

export interface HitRatesProps {
    p: PropPlayer;
    cat: Category;
    line: Line;
    /** Every game of his; null until they are in. */
    games: Game[] | null;
    loading: boolean;
    cuts: Cut[];
    onCuts: (cuts: Cut[]) => void;
    /** The window kept lit on the tape. */
    pinned: Window | null;
    onPin: (w: Window | null) => void;
    onPoint: (s: Spot | null) => void;
    seasons: { cur: string; prev: string };
}

/**
 * His hit rates on the line, each filling its share of the track; the line is the book's chance of the over.
 * They follow the cuts in force. Pointing at one lights its games on the tape; pressing Road (a season, the
 * opponent) cuts the tape to those games, pressing a window keeps it lit.
 */
export function HitRates({ p, cat, line, games, loading, cuts, onCuts, pinned, onPin, onPoint, seasons }: HitRatesProps) {
    const bar = barFor(p, line);
    const e = edge(p, line);
    const fair = p.fair?.[line.key];
    const spots: Spot[] = ['l5', 'l10', 'l20', 'cur', 'prev'];
    if (p.home != null) spots.push(p.home ? 'home' : 'road');
    if (p.opp) spots.push('vs');
    const rate = (s: Spot) => spotRate(s, p, cat, line, games, cuts);
    const text = (s: Spot) => {
        const r = rate(s);
        return r?.n ? `${r.hits} of ${r.n} over` : 'no games';
    };

    return (
        <Group
            title={
                <>
                    Hit rate {cuts.length ? <CutMark /> : null}
                </>
            }
            at={bar?.v ?? null}
            line={
                bar ? (
                    <span className={cn(bar.by === 'model' && 'text-model')}>
                        {bar.by === 'book' ? 'Book' : bar.by === 'model' ? 'Fair' : p.gp ? seasons.cur : seasons.prev} {Math.round(bar.v * 100)}%
                    </span>
                ) : null
            }
        >
            {spots.map(s => {
                const r = rate(s);
                const v = pct(r);
                const about: Partial<Record<Spot, string>> = {
                    l5: 'Last 5',
                    l10: 'Last 10',
                    l20: 'Last 20',
                    cur: seasons.cur,
                    prev: seasons.prev,
                    home: `Home, ${seasons.prev} and ${seasons.cur}`,
                    road: `Road, ${seasons.prev} and ${seasons.cur}`,
                    vs: `Last meetings with ${p.opp}`,
                };
                const other = s === 'home' ? 'road' : s === 'road' ? 'home' : null;
                return (
                    <Bar
                        key={s}
                        label={isWindow(s) ? s : cutLabel(s, p, seasons)}
                        fill={v}
                        at={bar?.v ?? null}
                        value={v == null ? none : `${Math.round(v * 100)}%`}
                        extra={r?.n ? `${r.hits}/${r.n}` : null}
                        title={`${about[s]}: ${text(s)}${other && games ? `; ${other} ${text(other)}` : ''}`}
                        share
                        thin={!!r && r.n > 0 && r.n < 5}
                        loading={loading && !r}
                        pressed={isWindow(s) ? pinned === s : cuts.includes(s)}
                        onPoint={on => onPoint(on ? s : null)}
                        onPress={isWindow(s) ? () => onPin(pinned === s ? null : s) : games && (r?.n || cuts.includes(s)) ? () => onCuts(toggleCut(cuts, s)) : undefined}
                    />
                );
            })}
            {/* On a line without a book price too, so picking one moves nothing below. */}
            {fair != null ? (
                <Bar
                    label="Fair"
                    tone="model"
                    fill={fair}
                    at={bar?.v ?? null}
                    value={`${Math.round(fair * 100)}%`}
                    extra={e == null ? null : <span className={cn('text-caption font-semibold', e > 0 ? 'text-pos' : e < 0 ? 'text-neg' : 'text-fg-2')}>{signed(e * 100, 1)}</span>}
                    title={`pony xG chance of the over: ${(fair * 100).toFixed(1)}%`}
                    share
                />
            ) : null}
        </Group>
    );
}

const USAGE: Record<UsageKey, { label: string; title: string; digits: number; share?: boolean }> = {
    toi: { label: 'TOI', title: 'Time on ice', digits: 1 },
    pp: { label: 'PP', title: 'Power-play time on ice', digits: 1 },
    att: { label: 'Att', title: 'Shot attempts per game (on net, missed and blocked)', digits: 1 },
    net: { label: 'On net', title: 'Share of attempts that reached the goalie', digits: 0, share: true },
    xg: { label: 'xG', title: 'pony xG of his unblocked attempts per game', digits: 2 },
};

/** How much he is used and shoots over his last 5, per game, whichever games are shown; the line is his own last 20. */
export function Usage({ games, cat, loading }: { games: Game[]; cat: Category; loading: boolean }) {
    const { read, row } = useReading();
    const all = usage(games);
    const text = (key: UsageKey, v: number) => (USAGE[key].share ? `${Math.round(v * 100)}%` : show(v, USAGE[key].digits));
    const on = all.find(u => u.key === read);
    return (
        <Group title="Last 5" line="L20" at={USUAL} note={on?.now != null && on.base != null ? [[USAGE[on.key].label, ''], ['L5', text(on.key, on.now)], ['L20', text(on.key, on.base)]] : null}>
            {USAGE_FOR[cat.key].map(key => {
                const { now, base } = all.find(u => u.key === key)!;
                const move = now != null && base != null ? now - base : null;
                return (
                    <Bar
                        key={key}
                        label={USAGE[key].label}
                        fill={now == null || base == null ? null : base ? (now / base) * USUAL : now ? 1 : 0}
                        at={USUAL}
                        value={now == null ? none : text(key, now)}
                        extra={move == null ? null : USAGE[key].share ? signed(Math.round(move * 100), 0) : signed(move, USAGE[key].digits)}
                        title={USAGE[key].title}
                        loading={loading && now == null}
                        {...row(key)}
                    />
                );
            })}
        </Group>
    );
}
