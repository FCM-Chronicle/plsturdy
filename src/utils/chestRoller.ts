import type { ItemType } from '../types';

export interface DropEntry {
  itemType: ItemType;
  weight: number; // % 확률 (합계 100)
}

export const CHEST_DROP_TABLE: DropEntry[] = [
  { itemType: 'shield_shard', weight: 40 },
  { itemType: 'defer_ticket', weight: 25 },
  { itemType: 'double_booster', weight: 20 },
  { itemType: 'real_reward', weight: 10 },
  { itemType: 'shield_full', weight: 5 },
];

export function rollChestReward(randomValue: number = Math.random()): ItemType {
  const roll = randomValue * 100;
  let cumulative = 0;

  for (const entry of CHEST_DROP_TABLE) {
    cumulative += entry.weight;
    if (roll < cumulative) {
      return entry.itemType;
    }
  }

  return 'shield_shard';
}
