import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/*
 * ── Serverless file tracing ────────────────────────────────────────────────
 * Server code builds fs paths with path.join(process.cwd(), ...), so the
 * tracer pulls in whole directories (the /playoffs function traced 163MB).
 *
 * Excludes strip everything no route reads; per-route includes add back the
 * files a route really reads. With Turbopack (the Next 16 default builder)
 * includes win over excludes, so a global `pipeline/**\/*.csv` exclude is safe.
 *
 * Careful: Turbopack matches BOTH sides loosely. A route key matches any route
 * that contains it ("/teams" also hits /api/teams/[abbr]/stats, "/" hits every
 * route), and a file glob matches any path that contains it ("data/x.csv"
 * also strips "public/data/x.csv"). Verified empirically on next 16.3.7.
 * Keep keys specific and never exclude a file some route might read.
 */

// Raw CSVs that app/playoffs/page.tsx still reads on every request. The
// include is only emitted while the page source mentions the file, so it
// drops out by itself once the precomputed playoff archive (G2) lands.
const PLAYOFFS_PAGE = "app/playoffs/page.tsx";
const PLAYOFFS_RAW_CSVS = [
  "pipeline/moneypuck_bios.csv",
  "pipeline/nhl_season_2025_2026_shifts.csv",
  "pipeline/nhl_season_2025_2026_shots.csv",
];

function sourceMentions(file: string, needle: string): boolean {
  try {
    return fs.readFileSync(path.join(process.cwd(), file), "utf8").includes(needle);
  } catch {
    return false;
  }
}

// The newest postseason with a page (public/data/playoffs/<year>/summary.json), as a season id. Every data commit
// is a new build, so the menu's playoffs link follows the pipeline and never leads to a page that is not there.
function newestPlayoffs(): string {
  const dir = path.join(process.cwd(), "public", "data", "playoffs");
  const years = fs.readdirSync(dir).filter((y) => fs.existsSync(path.join(dir, y, "summary.json")));
  const year = Math.max(...years.map(Number));
  return `${year - 1}${year}`;
}

// Never read at request time by any route.
const NEVER_READ_AT_RUNTIME = [
  "pipeline/**/*.csv",
  "pipeline/**/*.py",
  "pipeline/**/__pycache__/**",
  "pipeline/**/*.pkl",
  "pipeline/**/*.db",
  "pipeline/**/*.sh",
  "pipeline/**/*.plist",
  "pipeline/**/*.txt",
  "pipeline/**/*.md",
  "data/*.bak*",
  "data/**/*.bak*",
  "data/training_*",
  // Season-archive copies that only the pipeline reads. The tracer pulls them
  // in because `path.join(dataDir, 'gamestats.csv')` also matches
  // *_gamestats.csv, which pushed the home function over its 5MB budget.
  "data/nhl_season_*_gamestats.csv",
  "data/historical_pbp/**",
  "**/*.log",
  "**/*.pdf",
  "**/*.xlsx",
  "public/data/shots.csv",
  // Shot maps (~20MB and growing): only the browser fetches them (lib/shots.ts URLs).
  "public/data/skater_shots/**",
  "public/data/goalie_shots/**",
  // Every game of every skater on /props (~13MB): only the browser fetches them.
  "public/data/skater_log/**",
  "public/logos-animated/**",
  "output/**",
  "analysis/**",
  ".playwright-cli/**",
  "DailyImages/**",
  "SocialImages/**",
  // sharp/libvips (~28MB) was traced into every page function. No route
  // calls sharp: next/image optimisation runs in the platform's image
  // service (and `next start` loads sharp from node_modules directly).
  "node_modules/@img/**",
  "node_modules/sharp/**",
  // next/og's renderer (~3.2MB) is traced into every page function; only the
  // opengraph-image routes use it, and they get it back via an include below.
  "node_modules/next/dist/compiled/@vercel/og/**",
];

// Added back for the OG image routes (includes win over excludes; the key also
// matches /teams/[teamAbbr]/opengraph-image).
const OG_RUNTIME = ["node_modules/next/dist/compiled/@vercel/og/**"];

// Runtime fs reads that must be traced even when the tracer cannot see them.
// `node scripts/perf-budget.mjs --traces` checks every runtime route against
// RUNTIME_TRACE_REQUIREMENTS there, so a new fs read needs an entry in both.
const RUNTIME_STAMP_FILES = ["public/data/manifest.json", "public/data/last_updated.json", "data/last_updated.json"];
const RUNTIME_SCHEDULE = ["pipeline/data/nhl_schedule_*.json"];

/*
 * ── Security headers ───────────────────────────────────────────────────────
 * CSP ships report-only first: violations surface in the browser console
 * (the CI smoke suite fails on console errors) without breaking the page.
 * Next injects inline bootstrap scripts, so script-src needs 'unsafe-inline'
 * until nonces are wired through the root layout.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://mcp.figma.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://assets.nhle.com https://cms.nhl.bamgrid.com",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: https://mcp.figma.com" : ""}`,
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];

/*
 * ── Static asset caching ───────────────────────────────────────────────────
 * Logos/images change only when the repo changes. /data files are rewritten by
 * the hourly pipeline and every run redeploys, which purges the Vercel CDN, so
 * the edge can hold them (s-maxage) while browsers revalidate after a minute.
 *
 * No stale-while-revalidate on /data: Vercel forwards the directive to the
 * browser, which then answers the first request after a refresh from its old
 * copy (for up to the whole window) and only fetches the new file behind it,
 * so a page showed the previous run's numbers until it was reloaded.
 */
const WEEK = 60 * 60 * 24 * 7;
const DAY = 60 * 60 * 24;
const assetCache = `public, max-age=${WEEK}, stale-while-revalidate=${DAY}`;
const dataCache = "public, max-age=60, s-maxage=3600";
// Home: 5 minutes at the edge, then serve stale for up to 10 while one
// request re-renders. Browsers always revalidate. Next.js manages
// Cache-Control on dynamic pages itself, so the CDN directive also goes in
// CDN-Cache-Control, which Vercel's edge honours and Next leaves alone.
const HOME_EDGE = "s-maxage=300, stale-while-revalidate=600";
const homeCacheHeaders = [
  { key: "Cache-Control", value: `public, max-age=0, ${HOME_EDGE}` },
  { key: "CDN-Cache-Control", value: HOME_EDGE.replace("s-maxage", "max-age") },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { PLAYOFFS_SEASON: newestPlayoffs() },

  outputFileTracingExcludes: {
    "/*": NEVER_READ_AT_RUNTIME,
    // /playoffs/[season] is force-static (built once from
    // public/data/playoffs/<year>/summary.json) and /playoffs only redirects;
    // neither optimises images, so the sharp binaries are dead weight.
    "/playoffs": ["public/data/*.csv", "node_modules/@img/**", "node_modules/sharp/**"],
  },
  outputFileTracingIncludes: {
    // The site-wide data stamp (root layout) reads these. manifest.json is
    // written by the pipeline and may be absent in a fresh checkout, so the
    // tracer cannot find it on its own; an include makes it explicit.
    "/*": RUNTIME_STAMP_FILES,
    // nextGameFor (/teams/[teamAbbr]) and the /news "previous game" join read
    // the pipeline's season schedule at request time (both fail soft, so a
    // missing file would silently drop the Next game line on Vercel).
    "/news": RUNTIME_SCHEDULE,
    "/teams/[teamAbbr]": RUNTIME_SCHEDULE,
    "/opengraph-image": OG_RUNTIME,
    "/api/odds-history": ["public/data/SiteHistory/*.csv"],
    // Finished seasons' games: the goalies' last starts and the last meetings on the matchup card.
    "/api/matchup-details": ["pipeline/nhl_season_*_gamestats.csv", "pipeline/nhl_historical_gamestats.csv"],
    // The game page reads pony xG per shot (nightly file, else the xG v2
    // artifacts and shooting talent to score live shots) and the graded pregame call.
    "/players/pony": ["public/data/pony/*.json"],
    "/players/goalies": ["public/data/pony/*.json", "public/data/goalie_ratings.json"],
    "/players/[id]": ["public/data/pony/*.json", "public/data/player_ratings.json", "public/data/player_bio.json", "public/data/goalie_ratings.json"],
    // The /players row drawer: one skater's games of a season.
    "/players/skaters/[id]": ["public/data/pony/2*.json"],
    "/api/game-pack/[id]": [
      "public/data/player_ratings.json",
      "public/data/game_xg/*.json",
      "pipeline/models/xg2_booster.json",
      "pipeline/models/xg2_calibrators.json",
      "pipeline/bu/xg/models/handedness.json",
      "pipeline/shooting_talent.json",
      "data/prediction_history.json",
    ],
    "/games/[id]": [
      "public/data/player_ratings.json",
      "public/data/game_xg/*.json",
      "pipeline/models/xg2_booster.json",
      "pipeline/models/xg2_calibrators.json",
      "pipeline/bu/xg/models/handedness.json",
      "pipeline/shooting_talent.json",
      "data/prediction_history.json",
      "public/data/odds_closing.json",
      "public/data/season_projections_history.json",
    ],
    "/playoffs": PLAYOFFS_RAW_CSVS.filter((f) =>
      sourceMentions(PLAYOFFS_PAGE, path.basename(f)),
    ),
  },

  /*
   * public/logos/{TRI}.svg ARE the NHL dark-surface variants (byte-identical
   * to assets.nhle.com/logos/nhl/svg/{TRI}_dark.svg before SVGO). The explicit
   * /logos/{TRI}_dark.svg name is served from the same file instead of a
   * duplicate copy; use it wherever the old *_light.svg CDN URLs appeared.
   */
  async rewrites() {
    return {
      // beforeFiles: /teams and /api/teams/{TRI}/stats exist as prerendered
      // routes, so the ?season= forms must be rewritten before those match.
      beforeFiles: [
        // The league table is prerendered per season (app/teams/season/[season]),
        // so a shared ?season= link paints that season without a client swap.
        {
          source: "/teams",
          has: [{ type: "query", key: "season", value: "(?<season>\\d{8})" }],
          destination: "/teams/season/:season",
        },
        // Team stats are prerendered per season at /api/teams/{TRI}/stats/{seasonId};
        // keep the ?season= query form working without a dynamic function.
        {
          source: "/api/teams/:abbr/stats",
          has: [{ type: "query", key: "season", value: "(?<season>\\d{8})" }],
          destination: "/api/teams/:abbr/stats/:season",
        },
      ],
      afterFiles: [{ source: "/logos/:team([A-Z]{3})_dark.svg", destination: "/logos/:team.svg" }],
      fallback: [],
    };
  },

  /*
   * The old home-page tabs (/?tab=Teams, /?tab=2026-10-01 …) are redirected
   * by proxy.ts (lib/legacy-tab.ts): config redirects would carry ?tab= along
   * and can't match case-insensitively.
   */

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/logos/:path*", headers: [{ key: "Cache-Control", value: assetCache }] },
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: assetCache }] },
      { source: "/ponyxG_full.svg", headers: [{ key: "Cache-Control", value: assetCache }] },
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: dataCache }] },
      // The home page renders per request (it reads ?date=) but holds nothing
      // per viewer (favourites live in localStorage, live scores are polled
      // client-side). The CDN keys on the full URL, so every ?date= slate is
      // its own entry; each pipeline run redeploys and purges it. RSC
      // (client-navigation) requests keep Next's own no-store headers: they
      // share the URL with the HTML (Next answers a bare one with a 307 to
      // ?_rsc=), so a shared cache must never hold them under the page's key.
      { source: "/", missing: [{ type: "header", key: "rsc" }], headers: homeCacheHeaders },
    ];
  },
};

export default nextConfig;
