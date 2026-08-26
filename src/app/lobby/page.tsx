'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { gameService } from '@/services/gameService';
import { Game, Player } from '@/types/game';
import { signIn } from '@/lib/firebase';

const getTempUser = (): Player => {
  let uid = localStorage.getItem('sh_uid');
  if (!uid) {
    uid = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('sh_uid', uid);
  }
  return {
    uid,
    displayName: 'Player ' + uid.substr(-4)
  };
};



export default function LobbyPage() {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<Player | null>(null);

  useEffect(() => {
    const initAuth = async () => {
        try {
            const firebaseUser = await signIn();
            const player = {
                uid: firebaseUser.uid,
                displayName: `Player ${firebaseUser.uid.slice(0, 4)}`
            };
            setUser(player);
            fetchGames();
        } catch (e: any) {
            console.error("Auth failed:", e);
            if (e.code === 'auth/admin-restricted-operation' || e.message?.includes('admin-restricted-operation')) {
                alert("CONFIGURATION ERROR: You must enable 'Anonymous' Sign-in provider in your Firebase Console -> Authentication -> Sign-in method.");
            } else {
                alert(`Connection Failed: ${e.message || e}. Check Console.`);
            }
        }
    };
    initAuth();
  }, []);

  const fetchGames = async () => {
    try {
      const openGames = await gameService.getOpenGames();
      setGames(openGames);
    } catch (error) {
      console.error("Failed to fetch games:", error);
    }
  };

  const handleCreateGame = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const gameId = await gameService.createGame(user);
      router.push(`/game/${gameId}`);
    } catch (error) {
      console.error("Failed to create game:", error);
      alert("Failed to create game. Check console/API keys.");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGame = async (gameId: string) => {
    if (!user) return;
    setLoading(true);
    try {
      await gameService.joinGame(gameId, user);
      router.push(`/game/${gameId}`);
    } catch (error) {
      console.error("Failed to join game:", error);
      alert("Failed to join game.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-10">
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-orange-500">
            Sh*t Chess Lobby
          </h1>
          <div className="text-right">
             <div className="text-sm border border-neutral-700 rounded px-3 py-1 bg-neutral-800">
               Playing as: <span className="font-bold text-yellow-400">{user?.displayName}</span>
             </div>
             {user?.uid && <div className="text-xs text-neutral-500 mt-1">UID: {user.uid}</div>}
          </div>
        </header>

        <div className="mb-6 p-4 bg-red-900/20 border border-red-500/50 rounded text-sm text-red-200">
            <h3 className="font-bold mb-2">DEBUG STATUS:</h3>
            <ul className="list-disc ml-5 space-y-1">
                <li>Auth Status: {user ? <span className="text-green-400">SIGNED IN ✅</span> : <span className="text-red-400">NOT SIGNED IN ❌</span>}</li>
                <li>Games Loaded: {games.length}</li>
                <li>Last Error: {loading ? "Loading..." : "None (Check Console if empty)"}</li>
            </ul>
            <div className="mt-2 text-xs text-neutral-400">
                If you see "Missing or insufficient permissions" in console:
                <br/>1. Go to Firebase Console &rarr; Firestore &rarr; Rules.
                <br/>2. Change to: <code className="bg-black px-1">allow read, write: if true;</code> (Temporarily!)
            </div>
        </div>

        <section className="mb-8">
          <button 
            onClick={handleCreateGame}
            disabled={loading}
            className="w-full sm:w-auto px-8 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg transition-transform transform hover:scale-105 disabled:opacity-50 disabled:scale-100"
          >
            {loading ? 'Creating...' : '+ Create New Game'}
          </button>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4 text-neutral-400">Open Games</h2>
          {games.length === 0 ? (
            <div className="text-neutral-500 italic p-8 border border-dashed border-neutral-800 rounded-lg text-center">
              No open games found. Create one to start!
            </div>
          ) : (
            <div className="grid gap-4">
              {games.map((game) => (
                <div key={game.id} className="p-4 bg-neutral-800 rounded-lg border border-neutral-700 flex justify-between items-center hover:border-yellow-500/50 transition-colors">
                  <div>
                    <h3 className="font-bold">Game #{game.id.substr(0, 6)}</h3>
                    <p className="text-sm text-neutral-400">Host: {game.players.p1.displayName}</p>
                  </div>
                  <button
                    onClick={() => handleJoinGame(game.id)}
                    disabled={loading}
                    className="px-4 py-2 bg-neutral-700 hover:bg-green-600 text-white rounded transition-colors disabled:opacity-50"
                  >
                    Join Game
                  </button>
                </div>
              ))}
            </div>
          )}
          
          <button onClick={fetchGames} className="mt-4 text-sm text-neutral-500 hover:text-white underline decoration-dotted">
            Refresh List
          </button>
        </section>
      </div>
    </div>
  );
}
