import { describe, expect, it } from 'vitest';
import { gradeStart } from './goalie-start';

describe('gradeStart', () => {
    it('grades a start by its save percentage', () => {
        expect(gradeStart(30, 28)).toBe('quality');
        expect(gradeStart(31, 28)).toBe('quality'); // .9032
        expect(gradeStart(30, 27)).toBeNull(); // .900
        expect(gradeStart(20, 17)).toBeNull(); // .850
        expect(gradeStart(26, 22)).toBe('bad'); // .846
    });

    it('asks less of a night with 20 shots or fewer', () => {
        expect(gradeStart(18, 16)).toBe('quality'); // .889
        expect(gradeStart(27, 24)).toBeNull(); // the same .889 on more shots
    });

    it('counts a night without a shot as a clean one', () => {
        expect(gradeStart(0, 0)).toBe('quality');
    });
});
