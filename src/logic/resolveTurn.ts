import { BoardState, Move, Unit, Position } from '@/types/game';
import { UNIT_STATS } from './unitStats';

export function resolveTurn(
  currentBoard: BoardState,
  p1Moves: Move[],
  p2Moves: Move[]
): BoardState {
  const allMoves = [...p1Moves, ...p2Moves].sort((a, b) => 
    a.unitId.localeCompare(b.unitId)
  );

  let nextBoard = JSON.parse(JSON.stringify(currentBoard)) as BoardState;
  const unitMap = new Map(nextBoard.map(u => [u.id, u]));

  const moveActions = allMoves.filter(m => m.action === 'move');
  const attackActions = allMoves.filter(m => m.action === 'attack');
  // const specialActions = allMoves.filter(m => m.action === 'special'); // Future use

  
  const intendedPositions = new Map<string, Position>(); 
  const targetOccupancy = new Map<string, string[]>();

  nextBoard.forEach(u => {
    intendedPositions.set(u.id, { x: u.x, y: u.y });
  });

  for (const move of moveActions) {
    const unit = unitMap.get(move.unitId);
    if (!unit) continue;

    const stats = UNIT_STATS[unit.type];
    const dist = Math.max(Math.abs(move.target.x - unit.x), Math.abs(move.target.y - unit.y));
    if (dist <= stats.moveRange && dist > 0) {
       intendedPositions.set(unit.id, move.target);
    }
  }

  intendedPositions.forEach((pos, uid) => {
    const key = `${pos.x},${pos.y}`;
    const occupants = targetOccupancy.get(key) || [];
    occupants.push(uid);
    targetOccupancy.set(key, occupants);
  });

  const bouncedUnits = new Set<string>();
  
  targetOccupancy.forEach((occupants, key) => {
    if (occupants.length > 1) {
      
      occupants.forEach(uid => bouncedUnits.add(uid));
    }
  });
  
  let changes = true;
  while (changes) {
    changes = false;
    const targets = new Map<string, string[]>();
    intendedPositions.forEach((pos, uid) => {
        if (bouncedUnits.has(uid)) {
            const u = unitMap.get(uid)!;
            const key = `${u.x},${u.y}`;
             const list = targets.get(key) || [];
            list.push(uid);
            targets.set(key, list);
        } else {
             const key = `${pos.x},${pos.y}`;
             const list = targets.get(key) || [];
            list.push(uid);
            targets.set(key, list);
        }
    });

    targets.forEach((uids, key) => {
        if (uids.length > 1) {

             uids.forEach(uid => {
                 if (!bouncedUnits.has(uid)) {
                     const u = unitMap.get(uid)!;
                     const intended = intendedPositions.get(uid)!;
                     if (intended.x !== u.x || intended.y !== u.y) {
                         bouncedUnits.add(uid);
                         changes = true;
                     }
                 }
             });
        }
    });
  }

  nextBoard.forEach(u => {
      if (!bouncedUnits.has(u.id)) {
          const target = intendedPositions.get(u.id);
          if (target) {
              u.x = target.x;
              u.y = target.y;
          }
      }
  });

  const damageMap = new Map<string, number>();

  for (const move of attackActions) {
    const attacker = unitMap.get(move.unitId);
    if (!attacker) continue; 
    
    const stats = UNIT_STATS[attacker.type];
    
    const targetUnit = nextBoard.find(u => u.x === move.target.x && u.y === move.target.y);
    
    if (targetUnit) {
        const dist = Math.max(Math.abs(targetUnit.x - attacker.x), Math.abs(targetUnit.y - attacker.y));
        if (dist <= stats.attackRange) {
            const currentDmg = damageMap.get(targetUnit.id) || 0;
            damageMap.set(targetUnit.id, currentDmg + stats.damage);
        }
    }
  }

  nextBoard.forEach(u => {
      const dmg = damageMap.get(u.id) || 0;
      u.hp -= dmg;
  });

  nextBoard = nextBoard.filter(u => u.hp > 0);

  return nextBoard;
}
