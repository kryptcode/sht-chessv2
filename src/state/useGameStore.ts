import { create } from 'zustand';
import { Game, GameStatus, Player, Position } from '@/types/game';

interface GameState {
  game: Game | null;
  currentPhase: 'planning' | 'resolving';
  currentUser: Player | null;
  
  selectedUnitId: string | null;
  pendingMoves: Record<string, Position>; 

  setGame: (game: Game | null) => void;
  setPhase: (phase: 'planning' | 'resolving') => void;
  setUser: (user: Player | null) => void;
  
  selectUnit: (unitId: string | null) => void;
  planMove: (unitId: string, target: Position) => void;
  clearSelection: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  game: null,
  currentPhase: 'planning',
  currentUser: null,
  
  selectedUnitId: null,
  pendingMoves: {},

  setGame: (game) => set({ game }),
  setPhase: (phase) => set({ currentPhase: phase }),
  setUser: (user) => set({ currentUser: user }),
  
  selectUnit: (unitId) => set({ selectedUnitId: unitId }),
  planMove: (unitId, target) => set((state) => ({
      pendingMoves: { ...state.pendingMoves, [unitId]: target }
  })),
  clearSelection: () => set({ selectedUnitId: null }),
}));
