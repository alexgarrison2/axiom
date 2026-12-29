import { listArchiveSeasons } from '@/components/playoff/archive';

// /playoffs is a pointer, not a page: the newest postseason, running or
// finished. A route handler gives a real HTTP 307 (a redirect() inside a page
// streams a 1s meta refresh instead).
export const dynamic = 'force-dynamic';

export function GET(req: Request) {
    const [newest] = listArchiveSeasons();
    const url = new URL(newest ? `/playoffs/${newest}` : '/standings', req.url);
    // Keep any query (e.g. ?utm=) and let deep links like #series-b survive (fragments stay client-side).
    url.search = new URL(req.url).search;
    return new Response(null, { status: 307, headers: { Location: url.pathname + url.search, 'Cache-Control': 'public, max-age=0, s-maxage=3600' } });
}
