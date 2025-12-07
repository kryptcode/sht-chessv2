import { BoardState, Move, Unit, Position } from '@/types/game';
import { UNIT_STATS } from './unitStats';

export function resolveTurn(
  currentBoard: BoardState,
  p1Moves: Move[],
  p2Moves: Move[]
): BoardState {
  // 1. Combine and sort moves deterministically
  const allMoves = [...p1Moves, ...p2Moves].sort((a, b) => 
    a.unitId.localeCompare(b.unitId)
  );

  // Deep copy board to avoid mutation
  let nextBoard = JSON.parse(JSON.stringify(currentBoard)) as BoardState;
  const unitMap = new Map(nextBoard.map(u => [u.id, u]));

  // Separate moves by type
  const moveActions = allMoves.filter(m => m.action === 'move');
  const attackActions = allMoves.filter(m => m.action === 'attack');
  // const specialActions = allMoves.filter(m => m.action === 'special'); // Future use

  // 2. Validate and Plan Movement
  // We need to resolve simultaneous movement.
  // Strategy:
  // - Calculate intended target for each moving unit.
  // - Detect collisions (multiple units moving to same tile).
  // - Detect blocked path (unit moving to tile occupied by stationary unit).
  // - Resolve swaps (A -> B, B -> A) is allowed.
  
  const intendedPositions = new Map<string, Position>(); // unitId -> targetPos
  const targetOccupancy = new Map<string, string[]>(); // "x,y" -> [unitIds moving there]

  // Initialize intended positions with current positions
  nextBoard.forEach(u => {
    intendedPositions.set(u.id, { x: u.x, y: u.y });
  });

  // Apply move intents
  for (const move of moveActions) {
    const unit = unitMap.get(move.unitId);
    if (!unit) continue;

    // Validate ownership? (Assumed handled by caller usually, but could add here)
    // Validate Range
    const stats = UNIT_STATS[unit.type];
    const dist = Math.max(Math.abs(move.target.x - unit.x), Math.abs(move.target.y - unit.y));
    if (dist <= stats.moveRange && dist > 0) {
       intendedPositions.set(unit.id, move.target);
    }
  }

  // Build target occupancy map based on INTENDED positions
  intendedPositions.forEach((pos, uid) => {
    const key = `${pos.x},${pos.y}`;
    const occupants = targetOccupancy.get(key) || [];
    occupants.push(uid);
    targetOccupancy.set(key, occupants);
  });

  // Resolve Collisions
  // If > 1 unit claims a spot, they all bounce back to original?
  // Or do we prioritize?
  // Simple deterministic rule: If collision at target, ALL bounce back to start.
  // Exception: Swaps.
  // Wait, if A moves to (0,0) and B moves to (0,0), they collide. Both stay at start?
  // But if they stay at start, they might collide with something else? 
  // No, because start positions are unique.
  // So: iterate invalid targets.
  
  // Checking for collisions at the target
  const bouncedUnits = new Set<string>();
  
  targetOccupancy.forEach((occupants, key) => {
    if (occupants.length > 1) {
      // Collision! All bounce.
      occupants.forEach(uid => bouncedUnits.add(uid));
    }
  });

  // Also check if moving to a spot that is "stationary"?
  // Actually, `intendedPositions` covers EVERY unit.
  // So if I didn't move, my intended is my current.
  // If someone else moves to my current, and I didn't move, we have a collision (2 units at my current).
  // So the simple "group by target" handles:
  // - 2 moving units hit same spot.
  // - 1 moving unit hits a stationary unit.
  
  // Handling the "Bounce" properly:
  // If a unit bounces, it reverts to currentPos.
  // But reverting might cause collision at origin? 
  // No, originally unique.
  // But does it cascade? 
  // Example: A -> B, B -> C. C is stationary.
  // B hits C -> B bounces to B_origin.
  // A moves to B_origin. Now A hits B (who bounced).
  // This indicates we might need a multi-pass or dependency chain.
  // Or simplified: "Simultaneous execution".
  // If B is blocked, B stays at B_origin.
  // A *tried* to go to B_origin.
  // A and B collide at B_origin. 
  // So A should also bounce?
  // This is tricky for simultaneous. 
  // Standard "Diplomacy" style or simple?
  // I will implement: 
  // 1. Calculate ideal targets.
  // 2. Identify conflicts.
  // 3. ANY conflict invalidates the move participating in it.
  
  let changes = true;
  while (changes) {
    changes = false;
    // partition by target
    const targets = new Map<string, string[]>();
    intendedPositions.forEach((pos, uid) => {
        if (bouncedUnits.has(uid)) {
            // If bounced, treat as at Original Position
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

    // Detect overlap
    targets.forEach((uids, key) => {
        if (uids.length > 1) {
             // Conflict!
             // Mark all *moving* units involved as bounced.
             // If a unit is already bounced (stationary), it forces others to bounce.
             uids.forEach(uid => {
                 if (!bouncedUnits.has(uid)) {
                     // Check if it actually tried to move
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

  // 3. Execute Valid Moves
  nextBoard.forEach(u => {
      if (!bouncedUnits.has(u.id)) {
          const target = intendedPositions.get(u.id);
          if (target) {
              u.x = target.x;
              u.y = target.y;
          }
      }
  });

  // 4. Execute Attacks
  // Map unit id -> received damage
  const damageMap = new Map<string, number>();

  for (const move of attackActions) {
    const attacker = unitMap.get(move.unitId);
    if (!attacker) continue; // died or invalid? (Wait, dead units removed at end of turn. So they exist here).
    
    // Check range from NEW positions
    const stats = UNIT_STATS[attacker.type];
    
    // Find target unit at location?
    // Move.target is a Position. Need to find if unit is there.
    const targetUnit = nextBoard.find(u => u.x === move.target.x && u.y === move.target.y);
    
    if (targetUnit) {
        const dist = Math.max(Math.abs(targetUnit.x - attacker.x), Math.abs(targetUnit.y - attacker.y));
        if (dist <= stats.attackRange) {
            const currentDmg = damageMap.get(targetUnit.id) || 0;
            damageMap.set(targetUnit.id, currentDmg + stats.damage);
        }
    }
  }

  // Apply damage
  nextBoard.forEach(u => {
      const dmg = damageMap.get(u.id) || 0;
      u.hp -= dmg;
  });

  // 5. Remove Dead
  nextBoard = nextBoard.filter(u => u.hp > 0);

  return nextBoard;
}
