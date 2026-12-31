import { useId } from 'react';
import type { Prediction, Side, TeamRef } from '@/types/prediction';
import { TeamLogo } from '@/components/views/TeamLogo';
import { cn } from '@/lib/utils';

/** Goal posts as they are, so they never read as the red of a loss. */
const POST = '#d81f3a';

/** The puck on its way up to the net, its trail in the shooting team's colour. */
function Flight({ color }: { color: string }) {
    const trail = useId();
    return (
        <svg viewBox="0 0 76 26" className="h-[26px] w-[76px]">
            <linearGradient id={trail}>
                <stop stopColor={color} stopOpacity="0" />
                <stop offset="0.6" stopColor={color} stopOpacity="0.6" />
                <stop offset="1" stopColor={color} />
            </linearGradient>
            <path d="M0 23C24 22 44 16.5 60 6.5l7 10C46 21 24 23.6 0 23Z" fill={`url(#${trail})`} />
            <g transform="translate(64 10.5) rotate(-14)" fill="none">
                <path d="M-10-2.2v5C-10 5.5-5.5 7.6 0 7.6S10 5.5 10 2.8v-5Z" className="fill-bg stroke-fg-2" />
                <path d="M-6.5 2.6v3M-3.3 3.5v3M0 3.8v3M3.3 3.5v3M6.5 2.6v3" className="stroke-fg-3" strokeWidth="0.9" opacity="0.6" />
                <ellipse cy="-2.2" rx="10" ry="4.7" fill="#222d3f" className="stroke-fg-1" strokeWidth="1.2" />
                <ellipse cy="-2.5" rx="6" ry="2.3" className="stroke-fg-3" strokeWidth="0.8" opacity="0.6" />
            </g>
        </svg>
    );
}

/** The net from the shooter's side, its goal team standing in it. */
function Net({ team }: { team: TeamRef }) {
    const mesh = useId();
    return (
        <span className="relative flex h-10 w-[60px] items-end justify-center">
            <svg viewBox="0 0 60 40" fill="none" className="absolute inset-0">
                <pattern id={mesh} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45 30 20)">
                    <path d="M0 0H5M0 0V5" className="stroke-fg-1" strokeOpacity="0.34" strokeWidth="0.8" />
                </pattern>
                <path d="M4 40V8.5A4.5 4.5 0 0 1 8.5 4h43A4.5 4.5 0 0 1 56 8.5V40Z" fill={`url(#${mesh})`} />
                {/* The frame at the back, the posts, and the light on them. */}
                <path d="M5.5 5.5 13 13h34l7.5-7.5M13 13l-3 27M47 13l3 27" className="stroke-fg-1" strokeOpacity="0.4" />
                <path d="M3 40V8.5A5.5 5.5 0 0 1 8.5 3h43A5.5 5.5 0 0 1 57 8.5V40" stroke={POST} strokeWidth="3.4" />
                <path d="M2.3 40V8.5A6.2 6.2 0 0 1 8.5 2.3h43" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.8" />
            </svg>
            <TeamLogo tri={team.triCode} src={team.logoUrl} size={32} className="relative" />
        </span>
    );
}

/**
 * Who shoots on whom in the rows under it, drawn instead of written: the attacking crest, its shot, and the other
 * crest in its own net, standing on the rule as if it were the ice. Away stays left, so the second shot comes back.
 */
export function Attack({ by, p, colors }: { by: Side; p: Prediction; colors: Record<Side, string> }) {
    const shooter = p[by].team;
    const keeper = p[by === 'away' ? 'home' : 'away'].team;
    const words = `${shooter.triCode} attack v ${keeper.triCode} defence`;
    const back = by === 'home';
    return (
        <h4 data-attack={by} title={words} className="mb-1 border-b border-line pt-3">
            <span className="sr-only">{words}</span>
            <span aria-hidden="true" className={cn('flex items-end justify-center gap-1.5', back && 'flex-row-reverse')}>
                <span className="flex w-[60px] justify-center pb-0.5">
                    <TeamLogo tri={shooter.triCode} src={shooter.logoUrl} size={40} />
                </span>
                <span className={cn('self-center', back && '-scale-x-100')}>
                    <span className="bar-fill block">
                        <Flight color={colors[by]} />
                    </span>
                </span>
                <Net team={keeper} />
            </span>
        </h4>
    );
}
