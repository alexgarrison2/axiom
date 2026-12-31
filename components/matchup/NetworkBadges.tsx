import type { TvBroadcast } from '@/types/prediction';

/** Below ~360px of card width (phones) the pills tighten up and drop the team tag so two networks fit. */
const PILL =
    'inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-chip border border-line px-1 py-px text-micro font-medium tracking-normal text-fg-3 [@container(min-width:22.5rem)]:px-1.5 [@container(min-width:22.5rem)]:tracking-chip';

/** The card's TV networks (lib/matchup/networks): a logo when we have one, else the text pill. */
export function NetworkBadges({ tv }: { tv: TvBroadcast[] }) {
    if (!tv.length) return null;
    return (
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden" data-testid="tv-networks">
            <span className="sr-only">TV: </span>
            {tv.map(b => {
                const { logo, label = b.network } = b;
                const name = b.team ? `${label} (${b.team} broadcast)` : label;
                // A club crest already names the team, so it skips the text tag.
                const tag = b.team && !logo?.crest ? <span aria-hidden="true" className="hidden font-bold text-fg-2 [@container(min-width:22.5rem)]:inline">{b.team}</span> : null;
                if (logo) {
                    const img = (
                        // eslint-disable-next-line @next/next/no-img-element -- tiny static logos, no optimisation needed
                        <img
                            src={logo.src}
                            alt={name}
                            title={name}
                            width={logo.width}
                            height={logo.height}
                            decoding="async"
                            className="block shrink-0 object-contain"
                            style={{ height: logo.height, width: logo.width }}
                        />
                    );
                    return tag ? (
                        <span key={`${b.market}${b.network}`} className="inline-flex shrink-0 items-center gap-1 text-micro tracking-chip">
                            {tag}
                            {img}
                        </span>
                    ) : (
                        <span key={`${b.market}${b.network}`} className="inline-flex shrink-0 items-center">{img}</span>
                    );
                }
                return (
                    <span key={`${b.market}${b.network}`} className={PILL} title={name}>
                        {tag}
                        <span className="truncate">{label}</span>
                        {b.team ? <span className="sr-only"> ({b.team} broadcast)</span> : null}
                    </span>
                );
            })}
        </span>
    );
}

export default NetworkBadges;
