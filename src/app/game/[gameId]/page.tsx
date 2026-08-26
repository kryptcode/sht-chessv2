'use client';

import { useEffect, useState, use } from 'react';
import { useGameSubscription } from '@/hooks/useGameSubscription';
import { useGameStore } from '@/state/useGameStore';
import { gameService } from '@/services/gameService';
import { resolveTurn } from '@/logic/resolveTurn';
import { Player, Move } from '@/types/game';
import { signIn } from '@/lib/firebase';
import dynamic from 'next/dynamic';
import GameHUD from '@/components/GameHUD';

const GameCanvas = dynamic(() => import('@/components/Canvas/GameCanvas'), { ssr: false });



export default function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = use(params);
  const { game, currentUser, setUser, pendingMoves } = useGameStore();
  const [resolving, setResolving] = useState(false);
  
  useEffect(() => {
    const initAuth = async () => {
        try {
            const firebaseUser = await signIn();
            setUser({
                uid: firebaseUser.uid,
                displayName: `Player ${firebaseUser.uid.slice(0, 4)}`
            });
        } catch (e) {
            console.error("GamePage Auth failed", e);
            alert("Auth Failed. Check console.");
        }
    };
    initAuth();
  }, [setUser]);

  useGameSubscription(gameId);

  const isP1 = game?.players.p1.uid === currentUser?.uid;
  const isP2 = game?.players.p2?.uid === currentUser?.uid;
  const myRole = isP1 ? 'p1' : isP2 ? 'p2' : 'spectator';
  const myReady = myRole === 'p1' ? game?.players.p1.ready : (myRole === 'p2' ? game?.players.p2?.ready : false);

  useEffect(() => {
    if (!game || !isP1 || resolving) return;

    if (game.players.p1.ready && game.players.p2?.ready && game.status === 'active') {
      setResolving(true);
      
      const runResolution = async () => {
        try {
            const moves = await gameService.fetchAllMoves(game.id, game.turnNumber);
            
            const unitOwnerMap = new Map<string, 'p1'|'p2'>();
            game.boardState.forEach(u => unitOwnerMap.set(u.id, u.owner));
            
            const p1Moves = moves.filter(m => unitOwnerMap.get(m.unitId) === 'p1');
            const p2Moves = moves.filter(m => unitOwnerMap.get(m.unitId) === 'p2');
            
            const nextBoard = resolveTurn(game.boardState, p1Moves, p2Moves);
            
            await gameService.advanceTurn(game.id, nextBoard, game.turnNumber + 1);
        } catch (e) {
            console.error("HOST: Resolution failed", e);
        } finally {
            setResolving(false);
        }
      };
      
      runResolution();
    }
  }, [game, isP1, resolving]);

  const handleCommit = async () => {
    if (!game || !currentUser || myRole === 'spectator') return;
    
    const moves: Move[] = [];
    
    Object.entries(pendingMoves).forEach(([unitId, target]) => {
        const targetUnit = game.boardState.find(u => u.x === target.x && u.y === target.y);
        
        const isAttack = targetUnit && targetUnit.owner !== myRole;
        
        moves.push({
            unitId,
            action: isAttack ? 'attack' : 'move',
            target: { x: target.x, y: target.y }
        });
    });

    try {
        await gameService.submitMove(game.id, game.turnNumber, currentUser, moves);
        await gameService.setUserReady(game.id, myRole as 'p1' | 'p2', true);
    } catch (e) {
        console.error("Commit failed", e);
        alert("Failed to commit turn");
    }
  };

  if (!game) return <div className="p-8 text-white">Loading Game {gameId}...</div>;

  return (
    <div className="h-screen w-screen bg-stone-900 text-stone-200 overflow-hidden relative font-mono">
      
      <div className="absolute inset-0 flex items-center justify-center">
         <GameCanvas boardState={game.boardState} />
      </div>

      <div className="absolute top-0 left-0 w-full p-4 pointer-events-none flex justify-between">
          <div className="bg-stone-900/80 p-2 rounded text-yellow-500 font-bold border border-yellow-500/30">
              Sh*t Chess v2
          </div>
          <div className="bg-stone-900/80 p-2 rounded text-stone-300 border border-stone-700">
               Player: {currentUser?.displayName} ({myRole})
          </div>
      </div>

      <GameHUD 
        gameId={game.id}
        turnNumber={game.turnNumber}
        status={resolving ? 'RESOLVING' : game.status}
        myRole={myRole}
        isReady={myReady}
        onCommit={handleCommit}
      />
      
    </div>
  );
}
