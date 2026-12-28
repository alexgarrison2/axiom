import { expect, it } from 'vitest';
import { findPlayers } from './roster';

const roster = ['Matt Boldy', 'Matthew Knies', 'Tim Stützle', 'Ryan Nugent-Hopkins', 'James van Riemsdyk', 'Elias Pettersson', 'Emil Pettersson', 'Marcus Pettersson', 'T.J. Oshie'].map(name => ({ name }));
const fits = (printed: string) => findPlayers(printed, roster).map(p => p.name);

it('fits a name the way a book prints it', () => {
    expect(fits('Matt Boldy')).toEqual(['Matt Boldy']);
    expect(fits('M. Boldy')).toEqual(['Matt Boldy']);
    expect(fits('Matthew Boldy')).toEqual(['Matt Boldy']);
    expect(fits('Matt Knies')).toEqual(['Matthew Knies']);
    expect(fits('T. Stutzle')).toEqual(['Tim Stützle']);
    expect(fits('R. Nugent Hopkins')).toEqual([]);
    expect(fits('R. Nugent-Hopkins')).toEqual(['Ryan Nugent-Hopkins']);
    expect(fits('J. van Riemsdyk')).toEqual(['James van Riemsdyk']);
    expect(fits('T. Oshie')).toEqual(['T.J. Oshie']);
});

it('never settles for a guess: every player who fits comes back, and none who does not', () => {
    expect(fits('E. Pettersson')).toEqual(['Elias Pettersson', 'Emil Pettersson']);
    expect(fits('Elias Pettersson')).toEqual(['Elias Pettersson']);
    expect(fits('B. Boldy')).toEqual([]);
    expect(fits('Boldy')).toEqual([]);
});
