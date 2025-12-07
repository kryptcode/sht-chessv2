import { UnitType } from '@/types/game';

export interface UnitStats {
  maxHp: number;
  moveRange: number;
  attackRange: number;
  damage: number;
}

export const UNIT_STATS: Record<UnitType, UnitStats> = {
  Peasant: { maxHp: 3, moveRange: 1, attackRange: 1, damage: 1 },
  Brute: { maxHp: 6, moveRange: 1, attackRange: 1, damage: 2 },
  Archer: { maxHp: 2, moveRange: 1, attackRange: 3, damage: 1 },
  Wizard: { maxHp: 2, moveRange: 1, attackRange: 2, damage: 2 },
  Coward: { maxHp: 2, moveRange: 2, attackRange: 1, damage: 0 },
  Duck: { maxHp: 1, moveRange: 1, attackRange: 1, damage: 0 },
};
