// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Cuts } from '../Cuts';
import type { PropGame, PropPlayer } from '../model';

// jsdom has no scrolling: the strip brings a pressed button into view.
Element.prototype.scrollBy = () => {};
afterEach(cleanup);

const match = (o: Partial<PropGame> = {}) => ({ id: 1, away: 'WSH', home: 'NYI', day: 1, rest: { home: 2, away: 2 }, ...o }) as PropGame;
/** The buttons that say they are true of his game tonight. */
const outlined = (p: Partial<PropPlayer>, game: PropGame | null) => {
    render(<Cuts p={p as PropPlayer} game={game} games={[]} cuts={[]} onCuts={() => {}} seasons={{ cur: '26-27', prev: '25-26' }} />);
    const on = screen.queryAllByTitle(/as tonight/);
    expect(screen.getAllByRole('button').filter(b => b.classList.contains('ring-1'))).toEqual(on);
    return on.map(b => b.textContent);
};

describe('the situations of an opened row', () => {
    it("outlines what is true of tonight's game", () => {
        expect(outlined({ opp: 'NYI', home: 0 }, match())).toEqual(['Like tonight', 'Road', 'Day', 'Division']);
    });

    it('goes by his own team: at home, at night, outside the division, on a second night', () => {
        const game = match({ away: 'EDM', day: 0, rest: { home: 1, away: 2 } });
        expect(outlined({ opp: 'EDM', home: 1 }, game)).toEqual(['Like tonight', 'Home', 'Night', 'Non-div', 'B2B']);
    });

    it('outlines nothing for a skater who is off tonight', () => {
        expect(outlined({}, null)).toEqual([]);
    });
});
