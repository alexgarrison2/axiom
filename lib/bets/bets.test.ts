import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { MIN_PASSCODE, SESSION_SECONDS, loginReady, newSession, passcodeMatches, sessionValid } from './auth';
import { marketLabel, progress } from './format';
import { gradeLeg, gradeSlip, type Boxscore } from './grade';
import type { Leg, Slip } from './types';

const game = { gameId: '1', date: '2026-12-28', away: 'SJS', home: 'WPG', odds: -139 };
const assist: Leg = { ...game, kind: 'player', playerId: 7, name: 'A B', tri: 'SJS', stat: 'assists', side: 'over', line: 0.5 };

const box = (gameState: string, assists = 0, score: [number, number] = [0, 0], toi = '10:00'): Boxscore => ({
    gameState,
    awayTeam: { abbrev: 'SJS', score: score[0] },
    homeTeam: { abbrev: 'WPG', score: score[1] },
    playerByGameStats: { awayTeam: { forwards: [{ playerId: 7, assists, toi }] }, homeTeam: { goalies: [{ playerId: 9, saves: 20 }] } },
});
const status = (leg: Leg, b: Boxscore | null) => gradeLeg(leg, b).status;

describe('gradeLeg', () => {
    it('follows a 1+ prop from pregame to the final', () => {
        expect(gradeLeg(assist, { gameState: 'FUT' })).toMatchObject({ status: 'pending', value: null });
        expect(gradeLeg(assist, box('LIVE'))).toMatchObject({ status: 'live', value: 0 });
        expect(status(assist, box('LIVE', 1))).toBe('won');
        expect(status(assist, box('FINAL'))).toBe('lost');
        expect(progress(gradeLeg(assist, box('LIVE')))).toBe('0/1');
        expect(marketLabel(assist)).toBe('1+ AST');
    });

    it('voids a player who never played', () => {
        expect(status({ ...assist, playerId: 8 }, box('LIVE'))).toBe('void');
        expect(status(assist, box('FINAL', 0, [0, 0], '00:00'))).toBe('void');
        // On the bench at puck drop is not a scratch, and neither is a feed without its player table.
        expect(status(assist, box('LIVE', 0, [0, 0], '00:00'))).toBe('live');
        expect(status(assist, { gameState: 'LIVE' })).toBe('live');
    });

    it('settles unders only at the final, unless already beaten', () => {
        const under: Leg = { ...assist, side: 'under', line: 1 };
        expect(status(under, box('LIVE', 1))).toBe('live');
        expect(status(under, box('LIVE', 2))).toBe('lost');
        expect(status(under, box('OFF', 1))).toBe('push');
        expect(status(under, box('OFF', 0))).toBe('won');
    });

    it('grades team bets', () => {
        const ml: Leg = { ...game, kind: 'moneyline', tri: 'WPG' };
        const spread: Leg = { ...game, kind: 'spread', tri: 'WPG', line: -1.5 };
        const total: Leg = { ...game, kind: 'total', side: 'over', line: 5.5 };
        expect(status(ml, box('LIVE', 0, [0, 3]))).toBe('live');
        expect(status(ml, box('FINAL', 0, [2, 3]))).toBe('won');
        expect(status(spread, box('FINAL', 0, [2, 3]))).toBe('lost');
        expect(status({ ...spread, tri: 'SJS', line: 1.5 }, box('FINAL', 0, [2, 3]))).toBe('won');
        expect(status(total, box('LIVE', 0, [3, 3]))).toBe('won');
        expect(status(total, box('FINAL', 0, [2, 3]))).toBe('lost');
    });
});

describe('gradeSlip', () => {
    const slip: Slip = { id: 't', placedAt: '', stake: 10, odds: 264, toWin: 26.4, legs: [{ ...assist, odds: 100 }, { ...assist, gameId: '2', odds: -200 }] };
    const grade = (a: Boxscore | null, b: Boxscore | null) => gradeSlip(slip, new Map([['1', a], ['2', b]]));

    it('needs every leg, and one loss ends it', () => {
        expect(grade(null, null).status).toBe('pending');
        expect(grade(box('LIVE', 1), null).status).toBe('live');
        expect(grade(box('LIVE', 1), box('FINAL', 2))).toMatchObject({ status: 'won', toWin: 26.4 });
        expect(grade(box('FINAL'), box('LIVE')).status).toBe('lost');
    });

    it('re-prices a slip with a void leg, and refunds one with nothing left', () => {
        const out = box('FINAL', 0, [0, 0], '00:00');
        expect(grade(out, box('FINAL', 1))).toMatchObject({ status: 'won', toWin: 5 });
        expect(grade(out, out)).toMatchObject({ status: 'push', toWin: 0 });
    });
});

describe('owner session', () => {
    beforeEach(() => vi.stubEnv('OWNER_PASSCODE', 'a-long-test-passcode'));
    afterEach(() => vi.unstubAllEnvs());

    it('accepts only its own unexpired signature', () => {
        const now = 1_800_000_000_000;
        const token = newSession(now);
        const [exp, sig] = token.split('.');
        expect(sessionValid(token, now)).toBe(true);
        expect(sessionValid(token, now + SESSION_SECONDS * 1000 + 1000)).toBe(false);
        expect(sessionValid(`${Number(exp) + 1}.${sig}`, now)).toBe(false);
        expect(sessionValid(`${token}.x`, now)).toBe(false);
        expect(sessionValid(undefined, now)).toBe(false);
        vi.stubEnv('OWNER_PASSCODE', 'another-test-passcode');
        expect(sessionValid(token, now)).toBe(false);
    });

    it('stays shut without a passcode or with a short one', () => {
        for (const p of ['', 'x'.repeat(MIN_PASSCODE - 1)]) {
            vi.stubEnv('OWNER_PASSCODE', p);
            expect(loginReady()).toBe(false);
            expect(passcodeMatches(p)).toBe(false);
        }
    });

    it('answers 401 to a visitor without the session', async () => {
        const { GET } = await import('../../app/api/bets/route');
        const res = await GET(new NextRequest('http://localhost/api/bets?date=2026-12-28'));
        expect(res.status).toBe(401);
        expect(res.headers.get('cache-control')).toBe('private, no-store');
    });
});
