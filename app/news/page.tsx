import type { Metadata } from 'next';
import { NewsFeed } from '@/components/news/NewsFeed';
import { loadNewsFeed } from '@/components/news/feed-server';
import { countByFilter, REST_PAGE } from '@/components/news/model';

// News changes with every hourly pipeline run (each run redeploys).
export const revalidate = 900;

export const metadata: Metadata = {
    title: 'News',
    description: "Starting goalies, injuries and lineup news for tonight's NHL games, grouped by matchup.",
    alternates: { canonical: '/news' },
};

export default function NewsPage() {
    const { groups, day, today } = loadNewsFeed();
    // The league list's first page only (the full 30 days load right after): all of it put the HTML over its 400 KB budget.
    const preview = groups.map(g => (g.game ? g : { ...g, cards: g.cards.slice(0, REST_PAGE) }));
    const isToday = day === today;
    const dayLabel = day
        ? isToday
            ? 'Tonight'
            : new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase()
        : null;

    return (
        <main className="pb-tabbar">
            <div className="page py-5 md:py-7">
                <NewsFeed preview={preview} previewCounts={countByFilter(groups)} src="/news/feed" dayLabel={dayLabel} />
            </div>
        </main>
    );
}
