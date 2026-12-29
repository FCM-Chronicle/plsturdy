export type RpgRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type EquipmentSlot = 'weapon' | 'armor' | 'relic';
export type MaterialType = 'iron_shard' | 'sapphire_shard' | 'ancient_core' | 'arcane_dust';

export type RpgIconKey =
  | 'weapon_sword'
  | 'weapon_halberd'
  | 'weapon_daggers'
  | 'weapon_bow'
  | 'weapon_staff'
  | 'armor_chestplate'
  | 'armor_helm'
  | 'armor_cloak'
  | 'relic_grimoire'
  | 'relic_hourglass'
  | 'relic_ring'
  | 'relic_crown'
  | 'mat_iron_shard'
  | 'mat_sapphire_shard'
  | 'mat_blueprint'
  | 'mat_ancient_core'
  | 'mat_arcane_dust'
  | 'potion_hp'
  | 'badge1'
  | 'box'
  | 'shield'
  | 'fragment'
  | 'passCoupon'
  | 'boost'
  | 'rewardCoupon'
  | 'enemy_slime'
  | 'enemy_gremlin'
  | 'boss_phantom'
  | 'enemy_wisp'
  | 'enemy_mimic'
  | 'boss_sentinel'
  | 'enemy_shade'
  | 'enemy_colossus'
  | 'boss_golem';

export interface RpgStats {
  str: number; // 공격력 보정 (+2% / pt)
  int: number; // XP 보정 (+2% / pt)
  con: number; // 새벽 5시 피격 경감 + 최대 HP 보정
  per: number; // 치명타 & 코인 보정
}

export interface EquipmentDef {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: RpgRarity;
  iconKey: RpgIconKey;
  baseStats: RpgStats;
  perLevelStats: RpgStats;
  description: string;
  passiveLabel?: string;
  requiresBlueprint?: boolean;
  craftCost: {
    coins: number;
    materials: Partial<Record<MaterialType, number>>;
  };
}

export type EnchantId =
  | 'sharpness'
  | 'smite'
  | 'fire_aspect'
  | 'infinity'
  | 'unbreaking'
  | 'looting'
  | 'mending'
  | 'efficiency';

export interface EnchantDef {
  id: EnchantId;
  name: string;
  maxLevel: number;
  effectPerLevel: string;
  badgeClass: string;
}

export interface AppliedEnchant {
  id: EnchantId;
  level: number; // 1 ~ 5 (I ~ V)
}

export interface OwnedEquipment {
  id: string;
  level: number; // 0 ~ 10
  enchant?: AppliedEnchant;
}

export interface EnemyDef {
  id: string;
  name: string;
  zone: 1 | 2 | 3;
  tier: 'normal' | 'elite' | 'boss';
  iconKey: RpgIconKey;
  flavorLine: string;
  baseHp: number;
  baseAtk: number;
}

export interface ActiveEnemy {
  defId: string;
  wave: number;
  maxHp: number;
  currentHp: number;
  isBoss: boolean;
  isElite: boolean;
  weakenedByRetry?: boolean;
}

export type RunBuffId =
  | 'focus_prism'
  | 'chain_ink'
  | 'steady_heart'
  | 'lecture_heal'
  | 'coin_magnet'
  | 'crit_edge';

export interface RunBuffDef {
  id: RunBuffId;
  name: string;
  description: string;
  iconKey: RpgIconKey;
  rarity: RpgRarity;
}

export type RewardOptionPayload =
  | { kind: 'material'; material: MaterialType; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'buff'; buffId: RunBuffId }
  | { kind: 'coins'; amount: number }
  | { kind: 'potion'; amount: number }
  | { kind: 'shield_shard'; amount: number };

export interface RewardOption {
  id: string;
  title: string;
  subtitle: string;
  rarity: RpgRarity;
  iconKey: RpgIconKey;
  payload: RewardOptionPayload;
}

export interface PendingRewardChoice {
  id: string;
  wave: number;
  enemyName: string;
  isBoss: boolean;
  options: RewardOption[];
}

export interface GachaPullItem {
  id: string;
  kind: 'equipment' | 'blueprint' | 'material' | 'utility' | 'dust';
  rarity: RpgRarity;
  name: string;
  subtitle: string;
  iconKey: RpgIconKey;
  isDuplicate?: boolean;
  dustGained?: number;
}

export interface BattleHitFeedback {
  id: string;
  damage: number;
  isCrit: boolean;
  isOverdrive?: boolean;
  defeatedCount: number;
  sourceLabel: string;
  xpGained: number;
  leveledUp: boolean;
}

export interface RpgState {
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  wave: number;
  highestWave: number;
  checkpointWave: number; // 1, 11, 21, ...
  consecutiveFailsOnWave: number;
  totalKills: number;
  bossKills: Record<string, number>;
  enemy: ActiveEnemy;
  activeBuffs: RunBuffId[];
  pendingRewards: PendingRewardChoice[];
  materials: Record<MaterialType, number>;
  hpPotions: number;
  ownedEquipment: Record<string, OwnedEquipment>;
  equipped: Record<EquipmentSlot, string | null>;
  unlockedBlueprints: string[];
  gachaPityRare: number;
  gachaPityLegendary: number;
  totalGachaPulls: number;
  timerAttackRemainderSec: number;
  rulebookSeen: boolean;
  lastBattleLog?: string;
}
