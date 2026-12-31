// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviewPanel } from '../../../components/matchup/PreviewPanel';
import { packGames } from '../../../utils/team-stats/game-row';
import type { GameRow } from '../../../utils/team-stats/types';
import type { GameImplication } from '../../../utils/implications';
import type { GoalieView, Meeting, Prediction, SideDetails } from '../../../types/prediction';
import type { GameDetails } from '../../client-data';
import { SEASON_ID } from '../../season';
import { buildReference, restBuckets, unpackTeamGames, type TeamGamesPayload } from '../matchup-stats';
import { byTeams, fixture, withOverrides } from './fixtures';

const net = vi.hoisted(() => ({ load: (url: string): Promise<unknown> => Promise.reject(new Error(url)) }));
vi.mock('@/lib/client-data', () => ({ DEPLOY: 'test', loadJson: (url: string) => net.load(url) }));

/** Ten clubs, the first the best attack and the worst defence, the last the reverse; PIT is first, PHI last but one. */
const CLUBS = ['PIT', 'BOS', 'BUF', 'CAR', 'DAL', 'EDM', 'FLA', 'LAK', 'PHI', 'NYR'];
const YEAR = SEASON_ID.slice(0, 4);
const zq = [0, 0, 0, 0] as [number, number, number, number];
const none = { gf: zq, ga: zq, sf: zq, sa: zq, saves: zq, faced: zq, cf: zq, ca: zq, hdf: zq, hda: zq, xgf: zq, xga: zq, tl: zq, tt: zq, tti: zq, ctrl: zq };

/** Twelve games two days apart, home and road in turn; the first against tonight's opponent. */
function payload(tri: string): TeamGamesPayload {
    const k = CLUBS.indexOf(tri);
    const rows = Array.from({ length: 12 }, (_, i) => {
        const home = i % 2 === 0;
        const opp = i === 0 && (tri === 'PIT' || tri === 'PHI') ? (tri === 'PIT' ? 'PHI' : 'PIT') : CLUBS[(k + (i % 6) + 1) % 10] === (tri === 'PIT' ? 'PHI' : 'PIT') ? 'NYR' : CLUBS[(k + (i % 6) + 1) % 10];
        return {
            id: `${YEAR}02${String(k * 100 + i + 1).padStart(4, '0')}`, date: `${YEAR}-11-${String(2 * i + 1).padStart(2, '0')}`, season: SEASON_ID, type: 2, tri, opp, home, result: home ? 'RW' : 'RL', gn: i + 1,
            gf: 10 - k, ga: 10 - k, sf: 30, sa: 30, cf: 60 - k, ca: 50, cf5: 40, ca5: 40, hdf: 0, hda: 0, xgf: home ? 3 : 1, xga: home ? 1 : 3, xgane: 2,
            ppg: 1, ppga: 1, ppo: 4, pko: 4, ppt: 0, pkt: 0, saves: 20 + k, faced: 30, engf: 0, enga: 0, enppgf: 0, enppga: 0, enatt: 0, enattag: 0,
            tl: 0, tt: 0, tti: 0, ctrl: 1, sfirst: 0, bl1: 0, bl2: 0, bl3: 0, cw1: 0, cw2: 0, cw3: 0, gf2: 0, ga2: 0,
            starter: i % 3 === 0 ? 'Backup Goalie' : `Starter ${tri}`, oppStarter: '', p: none,
        } as GameRow;
    });
    return { tri, seasons: [SEASON_ID], games: packGames(rows, { periods: false }), xgf5: rows.map(() => 10 - k), xga5: rows.map(() => 10 - k), toi5: rows.map(() => 3000), rest: restBuckets(rows.map(r => r.date)) };
}
const teams = Object.fromEntries(CLUBS.map(t => [t, payload(t)]));
const league = { seasons: [SEASON_ID], ref: buildReference(new Map(CLUBS.map(t => [t, unpackTeamGames(teams[t])]))) };
const online = (url: string) => {
    const tri = /team\/([A-Z]{3})/.exec(url)?.[1];
    return Promise.resolve(tri ? teams[tri] : league);
};

const game = withOverrides(
    byTeams(fixture('opening_night'), 'PIT', 'PHI'),
    { date: `${YEAR}-11-25`, id: `${YEAR}029999`, confidenceGrade: 'C', confidenceNote: 'x', preseasonPrior: false, breakdown: [{ factor: 'home_ice', wp_delta_pts: 4 }] },
    { away: { goalie: 'Starter PIT', gp: 12, restDays: 1, isB2b: false }, home: { goalie: 'Starter PHI', gp: 12, restDays: 1, isB2b: false } },
);
const goalie = (o: Partial<GoalieView>): GoalieView => ({ name: 'Starter PIT', starter: true, cur: null, prev: null, gsaxPerGame: 0.31, gsaxSeason: null, gsaxCur: null, injury: null, rank: { rank: 4, outOf: 80 }, starts: [], ...o });
const side = (o: Partial<SideDetails> = {}): SideDetails => ({ lines: {}, lineImpacts: {}, grade: { value: 1.2, rank: 5, outOf: 32 } as SideDetails['grade'], lineupSource: null, lineupUpdatedAt: null, injuries: [], goalies: [goalie({})], recent: [], news: [], ...o });
const met = (id: string, date: string, o: Partial<Meeting> = {}): Meeting => ({
    id, date, home: false, gf: 2, ga: 5, extra: null, box: { xgf: 1, xga: 4, sf: 24, sa: 31, ppg: 0, ppo: 2, ppga: 1, pko: 3, starter: 'Past Penguin', oppStarter: 'Past Flyer' }, ...o,
});
const details = (o: Partial<GameDetails> = {}): GameDetails => ({ away: side(), home: side(), impactSeason: SEASON_ID, meetings: [met(`${Number(YEAR) - 1}020010`, `${YEAR}-01-10`)], tier: { range: '65+', w: 112, l: 44 }, picks: {}, ...o });

async function sheet(o: { p?: Prediction; data?: GameDetails | null; status?: 'ready' | 'loading' | 'error'; implication?: GameImplication | null } = {}) {
    const state = { status: o.status ?? 'ready', data: o.data === undefined ? details() : o.data } as Parameters<typeof PreviewPanel>[0]['state'];
    const { container } = render(<PreviewPanel p={o.p ?? game} phase="pre" state={state} implication={o.implication ?? null} />);
    await act(async () => {});
    return container;
}
const region = (root: HTMLElement, name: string) => within(root).getAllByRole('region', { name })[0];
/** A row of a tornado: the ranks at its tips, how long each bar is (0-100), who has the edge and what it says. */
const row = (root: HTMLElement, name: string, id: string) => {
    const li = region(root, name).querySelector<HTMLElement>(`[data-row="${id}"]`)!;
    return {
        ranks: [...li.querySelectorAll('[data-rank]')].map(r => r.textContent),
        long: [...li.querySelectorAll<HTMLElement>('[data-bar]')].map(b => 100 - parseFloat(/([\d.]+)%/.exec(b.style.clipPath)![1])),
        edge: li.dataset.edge,
        about: li.title,
    };
};
const log = (root: HTMLElement, which: string) => [...root.querySelectorAll(`[data-log="${which}"] li a`)].map(a => a.getAttribute('aria-label') ?? '');
const chip = (name: RegExp | string) => screen.getByRole('button', { name });

beforeEach(() => {
    net.load = online;
});
afterEach(cleanup);

describe('the matchup', () => {
    it("sets one team's attack against the other's defence, each bar as long as its rank is high, the better side lit", async () => {
        const root = await sheet();
        // PIT scores the most of the ten; PHI lets in the second fewest.
        const goals = row(root, 'Matchup', 'gf_gp');
        expect(goals.ranks).toEqual(['#1', '#2']);
        expect(goals.long[0]).toBeGreaterThan(goals.long[1]);
        expect(goals.edge).toBe('away');
        expect(goals.about).toBe('PIT goals for per game: 10.00, 1st of 10\nPHI goals against per game: 2.00, 2nd of 10');
        // The other way round: the worst defence against the ninth attack, away still first.
        expect(row(root, 'Matchup', 'ga_gp')).toMatchObject({ ranks: ['#10', '#9'], edge: 'home' });
        // Each half says whose net the shots are going at, in words behind the crests.
        expect([...root.querySelectorAll<HTMLElement>('h4[data-attack]')].map(h => [h.dataset.attack, h.title])).toEqual([
            ['away', 'PIT attack v PHI defence'],
            ['home', 'PHI attack v PIT defence'],
        ]);
        // The goalies stand against every goalie with a game; two alike light neither.
        expect(row(root, 'Matchup', 'goalie')).toMatchObject({ edge: 'none' });
        expect(row(root, 'Matchup', 'goalie').about).toContain('Starter PIT: +0.31 goals saved above expected per game, 4th of 80 goalies');
    });

    it('narrows each team to its own spot tonight: numbers, record and games together', async () => {
        const root = await sheet();
        const heads = () => region(root, 'Matchup').textContent!.match(/\d+ GP \d+-\d+-\d+/g);
        expect(heads()).toEqual(['12 GP 6-6-0', '12 GP 6-6-0']);
        expect(log(root, 'away')).toHaveLength(10);
        fireEvent.click(chip('Road/Home'));
        expect(heads()).toEqual(['6 GP 0-6-0', '6 GP 6-0-0']);
        expect(root.querySelectorAll('[data-small-sample]')).toHaveLength(2);
        expect(log(root, 'away')).toHaveLength(6);
        for (const a of log(root, 'away')) expect(a).toMatch(/ at [A-Z]{3}: loss /);
        for (const a of log(root, 'home')) expect(a).toMatch(/ vs [A-Z]{3}: win /);

        fireEvent.click(chip('Like tonight'));
        for (const name of ['Like tonight', 'Road/Home', /^Rest/, 'Starter']) expect(chip(name).getAttribute('aria-pressed')).toBe('true');
        // On the road, a day off before, his own starts: the 4th, 10th, ... of them in turn are the backup's.
        expect(heads()).toEqual(['4 GP 0-4-0', '4 GP 4-0-0']);
        expect(log(root, 'away')).toHaveLength(4);
        fireEvent.click(chip('Like tonight'));
        expect(heads()).toEqual(['12 GP 6-6-0', '12 GP 6-6-0']);
    });

    it('says Unavailable when the numbers do not load, never that there were no games', async () => {
        net.load = () => Promise.reject(new Error('offline'));
        const root = await sheet({ status: 'error', data: null });
        expect(region(root, 'Matchup').textContent).toContain('Unavailable');
        expect(root.textContent).not.toMatch(/No (games|meetings)/);
        expect(region(root, 'Matchup').querySelectorAll('[data-row]')).toHaveLength(0);
        expect(root.querySelectorAll('[data-log]')).toHaveLength(0);
    });

    it('holds its place while loading, with no number and no claim', async () => {
        net.load = () => new Promise(() => {});
        const root = await sheet({ status: 'loading', data: null });
        expect(region(root, 'Matchup').getAttribute('aria-busy')).toBe('true');
        expect(region(root, 'Matchup').querySelectorAll('[data-row]')).toHaveLength(15);
        expect(root.querySelectorAll('[data-rank], [data-log] li')).toHaveLength(0);
        expect(root.textContent).not.toMatch(/no (games|meetings)|\bGP\b/i);
    });
});

describe('the recent games', () => {
    it('run from the oldest to the newest, with every power play and penalty kill, and add them up', async () => {
        const root = await sheet();
        const games = log(root, 'home');
        expect(games[0]).toMatch(/^Nov 5 /);
        expect(games[9]).toBe('Nov 23 at DAL: loss 2-2, 25% of the expected goals (1.0 to 3.0), 1 for 4 on the power play, 3 of 4 penalties killed, Starter PHI in net, tonight\'s starter');
        const text = root.querySelector('[data-log="home"]')!.textContent;
        expect(text).toContain('Last 10 5-5-0');
        expect(text).toContain('Power play10/4025%');
        expect(text).toContain('Penalties killed30/4075%');
    });

    it("dot the games tonight's starter started, his record in them beside his name", async () => {
        const root = await sheet({ p: withOverrides(game, {}, { home: { goalie: null } }) });
        const strip = root.querySelector('[data-log="away"]')!;
        const dots = () => [...strip.querySelectorAll('[data-game]')].map(g => !!g.querySelector('[data-his]'));
        const his = [true, false, true, true, false, true, true, false, true, true];
        expect(dots()).toEqual(his);
        expect(log(root, 'away').map(said => said.endsWith("Starter PIT in net, tonight's starter"))).toEqual(his);
        expect(strip.querySelector('h4')!.textContent).toMatch(/With PIT 4-3-0$/);
        // The record counts what the numbers above count; the dots stay put.
        fireEvent.click(screen.getByRole('radio', { name: 'Last 5 games' }));
        expect(strip.querySelector('h4')!.textContent).toMatch(/With PIT 2-2-0$/);
        expect(dots()).toEqual(his);
        // No starter known yet: nothing to mark.
        const other = root.querySelector('[data-log="home"]')!;
        expect(other.querySelector('[data-his]')).toBeNull();
        expect(other.querySelector('h4')!.textContent).not.toMatch(/With/);
    });

    it('keep ten on the strip with the last five counted, the older ones stepping back', async () => {
        const root = await sheet();
        fireEvent.click(screen.getByRole('radio', { name: 'Last 5 games' }));
        const strip = root.querySelector('[data-log="away"]')!;
        expect(strip.textContent).toContain('Last 5 2-3-0');
        const back = () => [...strip.querySelectorAll('[data-game]')].map(g => g.className.includes('opacity-30'));
        expect(back()).toEqual([...Array(5).fill(true), ...Array(5).fill(false)]);
        // The starter's own among those five, as the numbers count them: the backup's start steps back too.
        fireEvent.click(chip('Starter'));
        expect(region(root, 'Matchup').textContent).toContain('4 GP 2-2-0');
        expect(strip.textContent).toContain('4 of last 5 2-2-0');
        expect(back()).toEqual([...Array(5).fill(true), false, false, true, false, false]);
    });

    it('say so before a team has played, and when the two have never met', async () => {
        const empty = (t: TeamGamesPayload): TeamGamesPayload => ({ ...t, games: { ...t.games, rows: [] }, xgf5: [], xga5: [], toi5: [], rest: [] });
        net.load = url => online(url).then(x => (/team\//.test(url) ? empty(x as TeamGamesPayload) : x));
        const root = await sheet({ data: details({ meetings: [] }) });
        expect(region(root, 'Recent games').textContent!.match(/No games yet/g)).toHaveLength(2);
        expect(region(root, 'Meetings').textContent).toContain('No meetings on record');
    });

    it('mark a game that went past regulation, won or lost', async () => {
        const late = (t: TeamGamesPayload): TeamGamesPayload => {
            const at = t.games.cols.indexOf('result');
            return { ...t, games: { ...t.games, rows: t.games.rows.map((r, i) => r.map((v, k) => (k === at ? ['OTW', 'SOW', 'OTL', 'SOL', 'RW', 'RL'][i % 6] : v))) } };
        };
        net.load = url => online(url).then(x => (/team\//.test(url) ? late(x as TeamGamesPayload) : x));
        const root = await sheet();
        const said = [...root.querySelectorAll('[data-log="away"] [data-game] b')].map(b => b.textContent);
        expect(said).toEqual(['OTL', 'SOL', 'W', 'L', 'OTW', 'SOW', 'OTL', 'SOL', 'W', 'L']);
    });

    it('leave the meetings alone through every filter, newest on the right, each in the colour of who won it', async () => {
        const old = [met(`${Number(YEAR) - 1}020010`, `${YEAR}-01-10`, { extra: 'SO' }), met(`${Number(YEAR) - 1}020001`, `${Number(YEAR) - 1}-12-01`, { home: true, gf: 4, ga: 1, box: null })];
        const root = await sheet({ data: details({ meetings: old }) });
        const before = log(root, 'meetings');
        expect(before).toHaveLength(3);
        expect(before[0]).toMatch(/^Dec 1 .* at PIT: PIT 4, PHI 1$/);
        expect(before[1]).toContain('at PHI: PIT 2, PHI 5 in SO, Past Penguin and Past Flyer in net, shots 24 to 31, power plays 0 for 2 and 1 for 3, expected goals 1.0 to 4.0');
        expect(before[2]).toContain('PIT 10, PHI 10');
        const ribbon = [...region(root, 'Meetings').querySelectorAll('li')];
        expect(ribbon.slice(0, 2).map(li => li.dataset.won)).toEqual(['away', 'home']);
        expect(ribbon[1].textContent).toMatch(/2-5SO.*@PHI.*PenguinFlyer2431.*0\/21\/3$/);
        fireEvent.click(chip('Like tonight'));
        expect(log(root, 'meetings')).toEqual(before);
    });

    it("set tonight's starters apart in the meetings", async () => {
        const once = met(`${Number(YEAR) - 1}020010`, `${YEAR}-01-10`);
        const root = await sheet({ data: details({ meetings: [{ ...once, box: { ...once.box!, starter: 'Starter PIT' } }] }) });
        const bold = [...region(root, 'Meetings').querySelectorAll('li:first-child .truncate')].map(e => [e.textContent, e.classList.contains('font-bold')]);
        expect(bold).toEqual([['PIT', true], ['Flyer', false]]);
    });
});

describe('the rest of the sheet', () => {
    it('puts our record at this confidence beside it, and warns while the season is young', async () => {
        const root = await sheet();
        expect(region(root, 'Why').firstElementChild!.textContent).toBe('Why65%+ picks 112-44 · Confidence Low');
        cleanup();
        const early = await sheet({ p: withOverrides(game, {}, { home: { gp: 4 } }), data: details({ tier: null }) });
        expect(region(early, 'Why').firstElementChild!.textContent).toBe('WhyConfidence Low · Early season');
    });

    it("shows each starter's last starts, and says when one is not announced", async () => {
        const start = [`${YEAR}-11-20`, 'BOS', 0, 28, 3, -0.6, 12, 60, 0] as const;
        const root = await sheet({ p: withOverrides(game, {}, { home: { goalie: null } }), data: details({ away: side({ goalies: [goalie({ starts: [[...start]] })] }) }) });
        const g = (s: string) => root.querySelector<HTMLElement>(`[data-goalie="${s}"]`)!;
        expect(g('away').textContent).toContain('+0.31 GSAx/GP');
        expect(g('away').querySelectorAll('li, tr, [data-start]').length).toBeGreaterThan(0);
        expect(g('home').textContent).toBe('Not announced');
    });

    it('draws what a win and a loss are worth, only for a team still in the race', async () => {
        const odds = (home: number, away: number) => ({ home_playoff_pct: home, away_playoff_pct: away });
        const implication = { home_current_playoff_pct: 99.6, away_current_playoff_pct: 41, scenarios: { home_reg_win: odds(99.7, 37), away_reg_win: odds(99.4, 46) } } as unknown as GameImplication;
        const root = await sheet({ implication });
        const stakes = region(root, 'Playoff odds at stake');
        const team = (s: string) => stakes.querySelector<HTMLElement>(`[data-odds="${s}"]`)!;
        const swing = (s: string) => [...team(s).querySelectorAll<HTMLElement>('[data-swing]')].map(b => [b.dataset.swing, b.style.right || b.style.left]);
        expect(team('away').title).toBe('PIT playoff odds: 41% now, 37% with a loss, 46% with a win');
        expect(team('away').lastElementChild!.textContent).toBe('41%L 37%W 46%');
        // Both stretches start where it stands now: the loss to the left of it, the win to the right.
        expect(swing('away')).toEqual([['lose', '59%'], ['win', '41%']]);
        // As good as in: where it stands, and nothing riding on tonight.
        expect(team('home').title).toBe('PHI playoff odds: 100% now');
        expect(swing('home')).toEqual([]);
        cleanup();
        const decided = await sheet({ implication: { ...implication, away_current_playoff_pct: 0.2 } });
        expect(within(decided).queryByRole('region', { name: 'Playoff odds at stake' })).toBeNull();
    });
});
