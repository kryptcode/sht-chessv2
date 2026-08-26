'use client';

import { useGameStore } from '@/state/useGameStore';

interface GameHUDProps {
  gameId: string;
  turnNumber: number;
  status: string;
  myRole: string;
  isReady: boolean | undefined;
  onCommit: () => void;
}

export default function GameHUD({ turnNumber, status, myRole, isReady, onCommit }: GameHUDProps) {
  const { pendingMoves, clearSelection, planMove } = useGameStore();

  const moveCount = Object.keys(pendingMoves).length;

  if (myRole === 'spectator') {
    return (
      <div className="absolute top-4 right-4 bg-black/80 p-4 rounded text-white border border-stone-600">
        Spectating Mode
      </div>
    );
  }

  return (
    <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-lg px-4 flex flex-col items-center gap-2 pointer-events-none">
       <div className="bg-stone-900/90 border border-stone-600 text-white px-6 py-2 rounded-full flex gap-4 pointer-events-auto shadow-lg">
           <span className="font-bold text-yellow-500">Turn {turnNumber}</span>
           <span className="text-stone-400">|</span>
           <span>{status.toUpperCase()}</span>
           <span className="text-stone-400">|</span>
           <span className={isReady ? "text-green-500 font-bold" : "text-stone-300"}>
               {isReady ? "READY" : "PLANNING"}
           </span>
       </div>

       <div className="flex gap-2 pointer-events-auto">
           {moveCount > 0 && !isReady && (
               <button 
                  onClick={() => {
                         if (confirm("Reset pending moves?")) {
                             window.location.reload(); 
                         }
                  }}
                  className="bg-red-900/80 hover:bg-red-800 text-white px-4 py-3 rounded font-bold transition-colors border border-red-700"
               >
                  RESET ({moveCount})
               </button>
           )}
           
           <button 
              onClick={onCommit}
              disabled={!!isReady}
              className={`px-8 py-3 rounded font-bold text-xl transition-transform transform active:scale-95 border-b-4
                  ${isReady 
                      ? "bg-green-700 border-green-900 text-green-200" 
                      : "bg-yellow-500 hover:bg-yellow-400 border-yellow-700 text-black shadow-yellow-500/20 shadow-lg"
                  }`}
           >
              {isReady ? "WAITING FOR OPPONENT..." : `COMMIT TURN ${moveCount > 0 ? `(${moveCount} moves)` : ''}`}
           </button>
       </div>
    </div>
  );
}
