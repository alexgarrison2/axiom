'use client';

import dynamic from 'next/dynamic';
import { createContext, useContext } from 'react';
import { NO_BETS } from '@/hooks/useBets';

/** The owner's bets on the slate; empty for everyone else. */
export const BetsContext = createContext(NO_BETS);

// Only a logged-in owner with a bet on the slate ever downloads these.
const CardLegs = dynamic(() => import('./GameLegs').then(m => m.CardLegs));
const RailLegs = dynamic(() => import('./GameLegs').then(m => m.RailLegs));
export const DayBets = dynamic(() => import('./DayBets').then(m => m.DayBets));

/** The legs on one game: rows at the foot of its card, or one-line text in the desktop rail (`compact`, inert). */
export function GameBets({ gameId, compact = false }: { gameId: string; compact?: boolean }) {
    const bets = useContext(BetsContext);
    if (!bets.byGame.has(gameId)) return null;
    return compact ? <RailLegs gameId={gameId} bets={bets} /> : <CardLegs gameId={gameId} bets={bets} />;
}
