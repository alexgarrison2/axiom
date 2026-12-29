import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GoalieStart } from '../model';
import { Starts } from '../Starts';

const night = (date: string, sa: number, ga: number, minutes: number, relieved: number, scored: number[]): GoalieStart => [date, 'BOS', 1, sa, ga, 0.4, Number(date.replace(/-/g, '')), minutes, relieved, scored];
const show = (rows: GoalieStart[]) => renderToStaticMarkup(<Starts rows={rows} avg={[26.6, 2.9]} current={2026} />);
/** The nights' accessible names, newest first. */
const names = (html: string) => [...html.matchAll(/aria-label="([^"]+goals saved above expected)"/g)].map(m => m[1]);

describe('the goalie log', () => {
    it('says how each start went and leaves a middling one without a word', () => {
        const html = show([
            night('2026-12-01', 30, 3, 60, 0, [1, 5, 9]),
            night('2026-12-03', 18, 2, 40, 1, [2, 4]),
            night('2026-12-05', 16, 4, 44, 1, [3, 8, 12, 16]),
            night('2026-12-07', 20, 5, 60, 0, [1, 2, 3, 4, 5]),
            night('2026-12-09', 25, 1, 60, 0, [7]),
        ]);
        expect(names(html)).toEqual([
            'Dec 9 vs BOS: 1 against on 25 shots in 60 minutes, quality start, 0.4 goals saved above expected',
            'Dec 7 vs BOS: 5 against on 20 shots in 60 minutes, bad start, 0.4 goals saved above expected',
            'Dec 5 vs BOS: 4 against on 16 shots in 44 minutes, pulled, 0.4 goals saved above expected',
            'Dec 3 vs BOS: 2 against on 18 shots in 40 minutes, left, 0.4 goals saved above expected',
            'Dec 1 vs BOS: 3 against on 30 shots in 60 minutes, 0.4 goals saved above expected',
        ]);
    });

    it('lights the shots that went in, in the order he faced them', () => {
        const blocks = [...show([night('2026-12-05', 6, 2, 60, 0, [2, 6])]).matchAll(/class="shrink-0 rounded-\[1\.5px\] ([^"]+)"/g)].map(m => (m[1].includes('bg-brand') ? 'G' : '.'));
        expect(blocks.join('')).toBe('.G...G');
    });

    it('sets last season off from this one', () => {
        const html = show([night('2026-03-01', 30, 2, 60, 0, [1, 2]), night('2026-12-05', 30, 2, 60, 0, [1, 2])]);
        expect(html.indexOf('25-26')).toBeGreaterThan(html.indexOf('Dec 5'));
        expect(html).not.toContain('26-27');
    });

    it('still draws a file from before minutes and shot order were in it', () => {
        const html = show([['2026-12-05', 'BOS', 0, 26, 4, -1.2, 2026020500]]);
        expect(names(html)).toEqual(['Dec 5 at BOS: 4 against on 26 shots, bad start, -1.2 goals saved above expected']);
        expect(html.match(/bg-brand/g)).toHaveLength(4);
    });
});
