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
  setDoc 
} from 'firebase/firestore';
import { Game, Player, Move, BoardState } from '@/types/game';

const GAMES_COLLECTION = 'games';

// Initial board setup (can be moved to a shared constant)
const INITIAL_BOARD: BoardState = [
  // P1 Units (Bottom)
  { id: 'p1_peasant1', owner: 'p1', type: 'Peasant', x: 0, y: 0, hp: 3 },
  { id: 'p1_peasant2', owner: 'p1', type: 'Peasant', x: 1, y: 0, hp: 3 },
  { id: 'p1_brute', owner: 'p1', type: 'Brute', x: 2, y: 0, hp: 6 },
  
  // P2 Units (Top) - Mirrored logic roughly, but just placing them for now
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
      status: 'active' // Or keep 'planning' if you want a ready text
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
    // Subcollection: games/{gameId}/moves/{turnNumber}_{playerUid}
    // Alternatively, just a 'moves' collection with a composite ID or fields.
    // Spec asked for: /games/{gameId}/moves/{turnNumber}
    // But both players submit for the same turn.
    // So we need to store them separately or merge? 
    // Spec says "Writes moves to a subcollection".
    // I will write to a doc named `${turnNumber}_${player.uid}` to avoid conflicts.
    
    const movesRef = doc(db, GAMES_COLLECTION, gameId, 'moves', `${turnNumber}_${player.uid}`);
    await setDoc(movesRef, {
      playerId: player.uid,
      moves,
      timestamp: Date.now()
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
