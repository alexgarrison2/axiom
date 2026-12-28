'use client';

import dynamic from 'next/dynamic';
import { createContext, useContext } from 'react';
import type { LegsByGame } from '@/hooks/useBets';

/** The legs of the owner's bets by game id; empty for everyone else. */
export const BetsContext = createContext<LegsByGame>(new Map());

// Only a logged-in owner with a bet on the slate ever downloads these.
const CardLegs = dynamic(() => import('./legs').then(m => m.CardLegs));
const RailLegs = dynamic(() => import('./legs').then(m => m.RailLegs));
export const DayBets = dynamic(() => import('./DayBets').then(m => m.DayBets));

/** The legs on one game: rows at the foot of its card, or one-line text in the desktop rail (`compact`, inert). */
export function GameBets({ gameId, compact = false }: { gameId: string; compact?: boolean }) {
    const legs = useContext(BetsContext).get(gameId);
    if (!legs?.length) return null;
    return compact ? <RailLegs legs={legs} /> : <CardLegs legs={legs} />;
}
