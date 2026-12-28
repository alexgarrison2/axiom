'use client';

import dynamic from 'next/dynamic';
import { createContext, useContext } from 'react';
import type { BetsByGame } from '@/hooks/useBets';

/** The owner's bets by game id; empty for everyone else. */
export const BetsContext = createContext<BetsByGame>(new Map());

// Only a logged-in owner with a bet on the slate ever downloads the strip.
const BetStrip = dynamic(() => import('./BetStrip').then(m => m.BetStrip));
const BetLines = dynamic(() => import('./BetStrip').then(m => m.BetLines));

/** The bets on one game: full rows on a card, one-line rows in the desktop rail (`compact`, inert). */
export function GameBets({ gameId, compact = false }: { gameId: string; compact?: boolean }) {
    const bets = useContext(BetsContext).get(gameId);
    if (!bets?.length) return null;
    return compact ? <BetLines bets={bets} /> : <BetStrip bets={bets} />;
}
