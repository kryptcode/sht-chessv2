export type UnitType = 'Peasant' | 'Brute' | 'Archer' | 'Wizard' | 'Coward' | 'Duck';

export type PlayerId = 'p1' | 'p2';

export interface Unit {
  id: string;
  owner: PlayerId;
  type: UnitType;
  x: number;
  y: number;
  hp: number;
}

export type BoardState = Unit[];

export type ActionType = 'move' | 'attack' | 'special';

export interface Position {
  x: number;
  y: number;
}

export interface Move {
  unitId: string;
  action: ActionType;
  target: Position;
}

export interface Player {
  uid: string;
  displayName: string | null;
}

export type GameStatus = 'planning' | 'active' | 'completed';

export interface Game {
  id: string;
  players: {
    p1: Player;
    p2: Player | null; // p2 is null until joined
  };
  status: GameStatus;
  turnNumber: number;
  boardState: BoardState;
  winner?: PlayerId | 'draw';
}
