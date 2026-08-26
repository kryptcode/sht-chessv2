import { db, getGameRef } from '@/lib/firebase';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  onSnapshot, 
  query, 
  where, 
  getDocs,
  doc, 
  setDoc,
  writeBatch
} from 'firebase/firestore';
import { Game, Player, Move, BoardState } from '@/types/game';

const GAMES_COLLECTION = 'games';

const INITIAL_BOARD: BoardState = [
  { id: 'p1_peasant1', owner: 'p1', type: 'Peasant', x: 0, y: 0, hp: 3 },
  { id: 'p1_peasant2', owner: 'p1', type: 'Peasant', x: 1, y: 0, hp: 3 },
  { id: 'p1_brute', owner: 'p1', type: 'Brute', x: 2, y: 0, hp: 6 },
  
  { id: 'p2_peasant1', owner: 'p2', type: 'Peasant', x: 0, y: 5, hp: 3 },
  { id: 'p2_peasant2', owner: 'p2', type: 'Peasant', x: 1, y: 5, hp: 3 },
  { id: 'p2_brute', owner: 'p2', type: 'Brute', x: 2, y: 5, hp: 6 },
];

export const gameService = {
  async createGame(user: Player): Promise<string> {
    const newGame: Omit<Game, 'id'> = {
      players: {
        p1: user,
        p2: null,
      },
      status: 'planning',
      turnNumber: 1,
      boardState: INITIAL_BOARD,
    };

    const docRef = await addDoc(collection(db, GAMES_COLLECTION), newGame);
    return docRef.id;
  },

  async joinGame(gameId: string, user: Player) {
    const gameRef = getGameRef(gameId);
    await updateDoc(gameRef, {
      'players.p2': user,
      status: 'active' 
    });
  },

  subscribeToGame(gameId: string, callback: (game: Game) => void) {
    const gameRef = getGameRef(gameId);
    return onSnapshot(gameRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({ id: snapshot.id, ...snapshot.data() } as Game);
      }
    });
  },

  async submitMove(gameId: string, turnNumber: number, player: Player, moves: Move[]) {
    const movesRef = doc(db, GAMES_COLLECTION, gameId, 'moves', `${turnNumber}_${player.uid}`);
    await setDoc(movesRef, {
      playerId: player.uid,
      moves,
      timestamp: Date.now()
    });

  },

  async setUserReady(gameId: string, role: 'p1' | 'p2', ready: boolean) {
    const gameRef = getGameRef(gameId);
    await updateDoc(gameRef, {
      [`players.${role}.ready`]: ready
    });
  },

  async fetchAllMoves(gameId: string, turnNumber: number): Promise<Move[]> {
      const q = query(
          collection(db, GAMES_COLLECTION, gameId, 'moves'),
      );
      
      const snapshot = await getDocs(collection(db, GAMES_COLLECTION, gameId, 'moves'));
      let moves: Move[] = [];
      snapshot.forEach(doc => {
          if (doc.id.startsWith(`${turnNumber}_`)) {
              moves = [...moves, ...(doc.data().moves as Move[])];
          }
      });
      return moves;
  },

  async advanceTurn(gameId: string, nextBoard: BoardState, nextTurn: number) {
      const gameRef = getGameRef(gameId);
      
      await updateDoc(gameRef, {
          boardState: nextBoard,
          turnNumber: nextTurn,
          'players.p1.ready': false,
          'players.p2.ready': false,
      });
  },
  
  async getOpenGames(): Promise<Game[]> {
    const q = query(
      collection(db, GAMES_COLLECTION), 
      where('status', '==', 'planning'),
      where('players.p2', '==', null)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Game));
  }
};
