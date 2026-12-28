import { loadNewsFeed } from '@/components/news/feed-server';
import { dataCacheHeaders } from '@/lib/http-cache';

// Every card /news can list as compact JSON; the page fetches it after first paint.
// Re-rendered as often as the page, and never held by the browser: an older copy would undo a newer page.
export const revalidate = 900;

export function GET() {
    return Response.json(loadNewsFeed().groups, { headers: dataCacheHeaders(0, revalidate) });
}
