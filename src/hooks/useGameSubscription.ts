'use client';

import { useEffect } from 'react';
import { gameService } from '@/services/gameService';
import { useGameStore } from '@/state/useGameStore';

export function useGameSubscription(gameId: string) {
  const setGame = useGameStore((state) => state.setGame);

  useEffect(() => {
    if (!gameId) return;

    const unsubscribe = gameService.subscribeToGame(gameId, (gameData) => {
      setGame(gameData);
    });

    return () => unsubscribe();
  }, [gameId, setGame]);
}
