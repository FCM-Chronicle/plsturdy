import type {
  ActiveEnemy,
  AppliedEnchant,
  BattleHitFeedback,
  EnchantId,
  EquipmentDef,
  GachaPullItem,
  MaterialType,
  OwnedEquipment,
  PendingRewardChoice,
  RewardOption,
  RpgRarity,
  RpgState,
  RpgStats,
  RunBuffId,
} from '../types/rpg';
import {
  ALL_ENCHANT_IDS,
  ALL_RUN_BUFF_IDS,
  ENEMY_DEFS,
  ENEMY_MAP,
  EQUIPMENT_DEFS,
  EQUIPMENT_MAP,
  MATERIAL_META,
  MAX_EQUIPMENT_LEVEL,
  RUN_BUFF_DEFS,
  ZONES,
} from './rpgData';

export const TIMER_TICK_SECONDS = 600; // 10분마다 타이머 공격
export const TIMER_OVERDRIVE_SECONDS = 1500; // 25분 집중 세션 = 필살기 발동

function makeRpgId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * 결정론적 난수 (주간 공통 시드 등 공정 비교용)
 */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getZoneForWave(wave: number): 1 | 2 | 3 {
  const block = Math.floor((Math.max(1, wave) - 1) / 10) % 3;
  return (block + 1) as 1 | 2 | 3;
}

export function getZoneInfo(wave: number) {
  const zone = getZoneForWave(wave);
  const loop = Math.floor((Math.max(1, wave) - 1) / 30) + 1;
  return {
    zone,
    loop,
    ...ZONES[zone],
  };
}

export function getCheckpointForWave(wave: number): number {
  if (wave <= 10) return 1;
  return Math.floor((wave - 1) / 10) * 10 + 1;
}

export function xpNeededForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(100 * Math.pow(lv, 1.35));
}

export function getRankTier(level: number): {
  title: string;
  badgeColor: string;
} {
  if (level >= 30) return { title: '마스터 아케인', badgeColor: '#d97706' };
  if (level >= 20) return { title: '사파이어 랭커', badgeColor: '#0284c7' };
  if (level >= 12) return { title: '골드 가디언', badgeColor: '#ca8a04' };
  if (level >= 6) return { title: '실버 스칼라', badgeColor: '#6366f1' };
  return { title: '브론즈 견습생', badgeColor: '#64748b' };
}

export function spawnEnemyForWave(wave: number, weakenedByRetry = false): ActiveEnemy {
  const safeWave = Math.max(1, Math.floor(wave));
  const zone = getZoneForWave(safeWave);
  const isBoss = safeWave % 10 === 0;
  const isElite = !isBoss && safeWave % 5 === 0;
  const tier = isBoss ? 'boss' : isElite ? 'elite' : 'normal';

  const candidates = ENEMY_DEFS.filter((e) => e.zone === zone && e.tier === tier);
  const rng = seededRandom(safeWave * 7919 + zone * 31);
  const picked = candidates[Math.floor(rng() * candidates.length)] ?? ENEMY_DEFS[0];

  // 완만한 로그라이트 스케일링 (초반 시원하게 썰리고, 고웨이브는 무기 강화로 돌파)
  const waveScale = 1 + (safeWave - 1) * 0.14 + Math.floor((safeWave - 1) / 10) * 0.25;
  const retryFactor = weakenedByRetry ? 0.8 : 1;
  const maxHp = Math.max(30, Math.round(picked.baseHp * waveScale * retryFactor));

  return {
    defId: picked.id,
    wave: safeWave,
    maxHp,
    currentHp: maxHp,
    isBoss,
    isElite,
    ...(weakenedByRetry ? { weakenedByRetry: true } : {}),
  };
}

export function createInitialRpgState(): RpgState {
  return {
    level: 1,
    xp: 0,
    hp: 100,
    maxHp: 100,
    wave: 1,
    highestWave: 1,
    checkpointWave: 1,
    consecutiveFailsOnWave: 0,
    totalKills: 0,
    bossKills: {},
    enemy: spawnEnemyForWave(1, false),
    activeBuffs: [],
    pendingRewards: [],
    materials: {
      iron_shard: 2, // 첫 시작 약간의 체험 재료
      sapphire_shard: 0,
      ancient_core: 0,
      arcane_dust: 0,
    },
    hpPotions: 1,
    ownedEquipment: {
      wpn_iron_blade: { id: 'wpn_iron_blade', level: 0 },
    },
    equipped: {
      weapon: 'wpn_iron_blade',
      armor: null,
      relic: null,
    },
    unlockedBlueprints: [],
    gachaPityRare: 0,
    gachaPityLegendary: 0,
    totalGachaPulls: 0,
    timerAttackRemainderSec: 0,
    rulebookSeen: false,
    lastBattleLog: '아케인 회랑에 입장했습니다. 공부로 첫 적을 공격하세요!',
  };
}

export function getEquipmentStats(def: EquipmentDef, level: number): RpgStats {
  const lv = Math.max(0, Math.min(MAX_EQUIPMENT_LEVEL, Math.floor(level)));
  return {
    str: Math.round((def.baseStats.str + def.perLevelStats.str * lv) * 10) / 10,
    int: Math.round((def.baseStats.int + def.perLevelStats.int * lv) * 10) / 10,
    con: Math.round((def.baseStats.con + def.perLevelStats.con * lv) * 10) / 10,
    per: Math.round((def.baseStats.per + def.perLevelStats.per * lv) * 10) / 10,
  };
}

export function getEquippedEnchantLevels(rpg: RpgState): Record<EnchantId, number> {
  const levels: Record<EnchantId, number> = {
    sharpness: 0,
    smite: 0,
    fire_aspect: 0,
    infinity: 0,
    unbreaking: 0,
    looting: 0,
    mending: 0,
    efficiency: 0,
  };
  for (const slot of ['weapon', 'armor', 'relic'] as const) {
    const id = rpg.equipped[slot];
    if (!id) continue;
    const enchant = rpg.ownedEquipment[id]?.enchant;
    if (enchant && enchant.id in levels) {
      // 동일 인챈트 중복 중첩 상한 V(5)
      levels[enchant.id] = Math.min(5, levels[enchant.id] + Math.max(1, Math.min(5, enchant.level)));
    }
  }
  return levels;
}

/**
 * 엔드콘텐츠 인챈트 롤 (마크식 I ~ V: V등급 단 3%!)
 */
export function rollRandomEnchant(current?: AppliedEnchant): AppliedEnchant {
  const pool = current ? ALL_ENCHANT_IDS.filter((id) => id !== current.id) : ALL_ENCHANT_IDS;
  const id = pool[Math.floor(Math.random() * pool.length)] ?? ALL_ENCHANT_IDS[0];
  const r = Math.random() * 100;
  let level = 1;
  if (r < 3) level = 5;
  else if (r < 11) level = 4;
  else if (r < 27) level = 3;
  else if (r < 55) level = 2;
  else level = 1;
  return { id, level };
}

export function computeTotalStats(rpg: RpgState): RpgStats {
  const base: RpgStats = {
    str: 2 + Math.floor((rpg.level - 1) * 0.8),
    int: 2 + Math.floor((rpg.level - 1) * 0.6),
    con: 2 + Math.floor((rpg.level - 1) * 0.6),
    per: 2 + Math.floor((rpg.level - 1) * 0.5),
  };

  for (const slot of ['weapon', 'armor', 'relic'] as const) {
    const eqId = rpg.equipped[slot];
    if (!eqId) continue;
    const owned = rpg.ownedEquipment[eqId];
    const def = EQUIPMENT_MAP[eqId];
    if (!owned || !def) continue;
    const s = getEquipmentStats(def, owned.level);
    base.str += s.str;
    base.int += s.int;
    base.con += s.con;
    base.per += s.per;
  }

  return {
    str: Math.round(base.str),
    int: Math.round(base.int),
    con: Math.round(base.con),
    per: Math.round(base.per),
  };
}

export function computeMaxHp(rpg: RpgState): number {
  const stats = computeTotalStats(rpg);
  return 100 + stats.con * 4;
}

export function getUpgradeCost(def: EquipmentDef, currentLevel: number): {
  coins: number;
  materials: Partial<Record<MaterialType, number>>;
} {
  const nextLv = currentLevel + 1;
  const rarityMult =
    def.rarity === 'legendary'
      ? 2.2
      : def.rarity === 'epic'
        ? 1.7
        : def.rarity === 'rare'
          ? 1.35
          : def.rarity === 'uncommon'
            ? 1.15
            : 1;

  const coins = Math.round((25 + nextLv * 22) * rarityMult);
  const materials: Partial<Record<MaterialType, number>> = {
    iron_shard: Math.max(1, Math.round((1 + nextLv * 0.9) * (def.rarity === 'common' ? 1 : 1.1))),
  };
  if (nextLv >= 4 || def.rarity === 'rare' || def.rarity === 'epic' || def.rarity === 'legendary') {
    materials.sapphire_shard = Math.max(1, Math.floor(nextLv / 2));
  }
  if (nextLv >= 8) {
    materials.ancient_core = nextLv >= 10 ? 2 : 1;
  }
  return { coins, materials };
}

export function generateWaveRewardChoice(
  wave: number,
  enemyName: string,
  isBoss: boolean,
  rpg: RpgState,
): PendingRewardChoice {
  const options: RewardOption[] = [];
  const injured = rpg.hp < rpg.maxHp * 0.72;

  // 1) 전리품 재료 선택지 (항상 포함)
  if (isBoss) {
    options.push({
      id: makeRpgId('opt'),
      title: '고대 보스 코어 ×1',
      subtitle: '전설/영웅 제작 및 고단계 돌파 핵심 재료',
      rarity: 'legendary',
      iconKey: 'mat_ancient_core',
      payload: { kind: 'material', material: 'ancient_core', amount: 1 },
    });
  } else if (wave % 5 === 0 || wave >= 11) {
    const amount = wave % 5 === 0 ? 2 : 1;
    options.push({
      id: makeRpgId('opt'),
      title: `사파이어 결정 ×${amount}`,
      subtitle: '희귀 장비 제작 및 중반 강화 재료',
      rarity: 'rare',
      iconKey: 'mat_sapphire_shard',
      payload: { kind: 'material', material: 'sapphire_shard', amount },
    });
  } else {
    const amount = 2 + Math.floor(wave / 6);
    options.push({
      id: makeRpgId('opt'),
      title: `아케인 철편 ×${amount}`,
      subtitle: '공방 무기·방어구 제작 및 강화 재료',
      rarity: 'common',
      iconKey: 'mat_iron_shard',
      payload: { kind: 'material', material: 'iron_shard', amount },
    });
  }

  // 2) 임시 런 축복 (아직 안 가진 버프 우선) 또는 HP 회복
  const availableBuffs = ALL_RUN_BUFF_IDS.filter((id) => !rpg.activeBuffs.includes(id));
  if (availableBuffs.length > 0 && (!injured || Math.random() < 0.65)) {
    const buffId: RunBuffId = availableBuffs[Math.floor(Math.random() * availableBuffs.length)];
    const buff = RUN_BUFF_DEFS[buffId];
    options.push({
      id: makeRpgId('opt'),
      title: `[축복] ${buff.name}`,
      subtitle: buff.description,
      rarity: buff.rarity,
      iconKey: buff.iconKey,
      payload: { kind: 'buff', buffId },
    });
  } else {
    const healAmt = isBoss ? 45 : 30;
    options.push({
      id: makeRpgId('opt'),
      title: `HP +${healAmt} 회복`,
      subtitle: '즉시 체력을 회복해 다음 웨이브에 대비합니다.',
      rarity: 'uncommon',
      iconKey: 'potion_hp',
      payload: { kind: 'heal', amount: healAmt },
    });
  }

  // 3) 보너스 코인 / 포션 / 쉴드 파편
  const roll3 = Math.random();
  if (injured && roll3 < 0.45) {
    options.push({
      id: makeRpgId('opt'),
      title: 'HP 회복 포션 ×1',
      subtitle: '가방에 보관해 두고 필요할 때 즉시 회복합니다.',
      rarity: 'uncommon',
      iconKey: 'potion_hp',
      payload: { kind: 'potion', amount: 1 },
    });
  } else if (isBoss || roll3 < 0.25) {
    options.push({
      id: makeRpgId('opt'),
      title: '스트릭 쉴드 파편 ×1',
      subtitle: '3개를 모으면 1과목 스트릭 쉴드로 합체됩니다.',
      rarity: 'rare',
      iconKey: 'fragment',
      payload: { kind: 'shield_shard', amount: 1 },
    });
  } else {
    const bonusCoins = (isBoss ? 80 : 30) + Math.min(60, wave * 2);
    options.push({
      id: makeRpgId('opt'),
      title: `보너스 코인 +${bonusCoins}`,
      subtitle: '가챠 상자 및 공방 강화에 즉시 사용할 수 있습니다.',
      rarity: 'uncommon',
      iconKey: 'box',
      payload: { kind: 'coins', amount: bonusCoins },
    });
  }

  return {
    id: makeRpgId('rew'),
    wave,
    enemyName,
    isBoss,
    options,
  };
}

export interface AttackContext {
  basePower: number;
  baseXp: number;
  sourceLabel: string;
  isTimer?: boolean;
  isOverdrive?: boolean;
  isTaskComplete?: boolean;
  streak: number;
  acwrOptimal: boolean;
  doubleBoosterActive: boolean;
}

export function applyRpgAttack(
  prev: RpgState,
  ctx: AttackContext,
): {
  nextRpg: RpgState;
  bonusCoins: number;
  feedback: BattleHitFeedback;
} {
  const stats = computeTotalStats(prev);
  const maxHp = computeMaxHp(prev);
  const buffs = new Set(prev.activeBuffs);
  const enchants = getEquippedEnchantLevels(prev);

  let mult = 1 + stats.str * 0.02;
  // 스트릭 콤보 (최대 +50%)
  mult *= 1 + Math.min(0.5, Math.max(0, ctx.streak) * 0.05);
  // ACWR 최적 컨디션 버프 (+15%)
  if (ctx.acwrOptimal) mult *= 1.15;
  // 더블 부스터 활성 시 +20%
  if (ctx.doubleBoosterActive) mult *= 1.2;
  // 장비 패시브
  if (prev.equipped.weapon === 'wpn_starlight_quill') mult *= 1.2;
  if (ctx.isTimer && prev.equipped.weapon === 'wpn_arcane_halberd') mult *= 1.15;
  if (ctx.isOverdrive && prev.equipped.relic === 'rel_chrono_glass') mult *= 1.25;
  // 런 축복
  if (buffs.has('crit_edge')) mult *= 1.2;
  if (ctx.isTimer && buffs.has('focus_prism')) mult *= 1.35;
  // 마크식 엔드콘텐츠 인챈트 (밸런스 조정 + 최대 V 캡)
  if (enchants.sharpness > 0) mult *= 1 + enchants.sharpness * 0.04;
  if (enchants.smite > 0 && (prev.enemy.isBoss || prev.enemy.isElite)) {
    mult *= 1 + enchants.smite * 0.06;
  }
  if (ctx.isTimer && enchants.infinity > 0) {
    mult *= 1 + enchants.infinity * 0.06;
  }

  // 치명타 판정
  const critChance = Math.min(
    0.85,
    0.08 + stats.per * 0.012 + (buffs.has('chain_ink') ? 0.15 : 0),
  );
  const isCrit = Boolean(ctx.isOverdrive) || Math.random() < critChance;
  const critMult = prev.equipped.weapon === 'wpn_starlight_quill' ? 1.85 : 1.6;
  if (isCrit) mult *= critMult;

  // 발화(fire_aspect) 추가 고정 화상 피해
  const burnBonus = enchants.fire_aspect * 4;
  const totalDamage = Math.max(5, Math.round(ctx.basePower * mult) + burnBonus);

  // XP 계산 & 레벨업 (효율 efficiency)
  let xpMult = 1 + stats.int * 0.02;
  if (ctx.acwrOptimal) xpMult *= 1.15;
  if (enchants.efficiency > 0) xpMult *= 1 + enchants.efficiency * 0.05;
  const xpGained = Math.max(4, Math.round(ctx.baseXp * xpMult));

  let level = prev.level;
  let xp = prev.xp + xpGained;
  let hp = Math.min(maxHp, prev.hp);
  let leveledUp = false;

  while (xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
    leveledUp = true;
  }

  // 과목 완료 회복 축복 & 수선(mending) 인챈트
  if (ctx.isTaskComplete) {
    const healAmt = (buffs.has('lecture_heal') ? 8 : 0) + enchants.mending * 2;
    if (healAmt > 0) hp = Math.min(maxHp, hp + healAmt);
  }
  if (leveledUp) {
    hp = maxHp; // 레벨업 시 HP 전체 회복
  }

  // 오버킬 연쇄 처리 (최대 3마리 연속 처치)
  let remainingDmg = totalDamage;
  let enemy: ActiveEnemy = { ...prev.enemy };
  let wave = prev.wave;
  let highestWave = prev.highestWave;
  let checkpointWave = prev.checkpointWave;
  let totalKills = prev.totalKills;
  let consecutiveFailsOnWave = prev.consecutiveFailsOnWave;
  const bossKills = { ...prev.bossKills };
  const pendingRewards = [...prev.pendingRewards];
  let bonusCoins = 0;
  let defeatedCount = 0;

  while (remainingDmg > 0 && defeatedCount < 3) {
    if (remainingDmg < enemy.currentHp) {
      enemy.currentHp -= remainingDmg;
      remainingDmg = 0;
      break;
    }

    // 처치!
    remainingDmg -= enemy.currentHp;
    defeatedCount += 1;
    totalKills += 1;
    consecutiveFailsOnWave = 0;

    const enemyDef = ENEMY_MAP[enemy.defId];
    const enemyName = enemyDef?.name ?? `웨이브 ${enemy.wave} 적`;

    if (enemy.isBoss) {
      bossKills[enemy.defId] = (bossKills[enemy.defId] ?? 0) + 1;
      bonusCoins += 40;
    }
    if (buffs.has('coin_magnet')) {
      bonusCoins += 12;
    }
    if (enchants.looting > 0) {
      bonusCoins += enchants.looting * 3;
    }

    // 3택 1 보상 큐에 추가 (최대 10개 보관)
    if (pendingRewards.length < 10) {
      pendingRewards.push(
        generateWaveRewardChoice(enemy.wave, enemyName, enemy.isBoss, {
          ...prev,
          hp,
          maxHp,
          activeBuffs: prev.activeBuffs,
        }),
      );
    }

    wave += 1;
    if (wave > highestWave) highestWave = wave;
    const nextCp = getCheckpointForWave(wave);
    if (nextCp > checkpointWave) checkpointWave = nextCp;

    enemy = spawnEnemyForWave(wave, false);
  }

  const nextMaxHp = computeMaxHp({ ...prev, level });
  const nextHp = leveledUp ? nextMaxHp : Math.min(nextMaxHp, hp);
  const currentDefName = ENEMY_MAP[enemy.defId]?.name ?? '적';
  const lastBattleLog =
    defeatedCount > 0
      ? `${ctx.sourceLabel} → ${totalDamage} DMG${isCrit ? ' (CRIT!)' : ''} · ${defeatedCount}마리 처치! (W-${wave} ${currentDefName})`
      : `${ctx.sourceLabel} → ${currentDefName}에게 ${totalDamage} DMG${isCrit ? ' (CRIT!)' : ''}`;

  const nextRpg: RpgState = {
    ...prev,
    level,
    xp,
    hp: nextHp,
    maxHp: nextMaxHp,
    wave,
    highestWave,
    checkpointWave,
    consecutiveFailsOnWave,
    totalKills,
    bossKills,
    enemy,
    pendingRewards,
    lastBattleLog,
  };

  return {
    nextRpg,
    bonusCoins,
    feedback: {
      id: makeRpgId('hit'),
      damage: totalDamage,
      isCrit,
      isOverdrive: ctx.isOverdrive,
      defeatedCount,
      sourceLabel: ctx.sourceLabel,
      xpGained,
      leveledUp,
    },
  };
}

/**
 * 새벽 5시 미완료 과목 반격 정산 (인벤세이브: 코인·장비·재료 100% 보존!)
 */
export function applyRolloverCounterAttack(
  prev: RpgState,
  missedCount: number,
): RpgState {
  if (missedCount <= 0) return prev;
  const stats = computeTotalStats(prev);
  const maxHp = computeMaxHp(prev);
  const buffs = new Set(prev.activeBuffs);
  const enchants = getEquippedEnchantLevels(prev);

  const perMissBase = Math.max(5, 15 - Math.floor(stats.con * 0.7));
  let dmgFactor = buffs.has('steady_heart') ? 0.7 : 1;
  if (enchants.unbreaking > 0) {
    dmgFactor *= Math.max(0.6, 1 - enchants.unbreaking * 0.05);
  }
  const perMiss = Math.max(4, Math.round(perMissBase * dmgFactor));
  const totalDamage = perMiss * Math.min(6, missedCount); // 하루 최대 6과목분 상한
  const remainingHp = prev.hp - totalDamage;

  if (remainingHp > 0) {
    return {
      ...prev,
      hp: remainingHp,
      maxHp,
      lastBattleLog: `새벽 5시 정산: 미완료 ${missedCount}과목 반격으로 HP -${totalDamage} 피격`,
    };
  }

  // HP = 0 → 인벤세이브! 코인·장비·재료·설계도 100% 보존, 체크포인트 복귀 + 임시 축복만 초기화
  const nextFails = prev.consecutiveFailsOnWave + 1;
  const weaken = nextFails >= 2;
  const returnWave = Math.max(1, prev.checkpointWave);

  return {
    ...prev,
    hp: maxHp,
    maxHp,
    wave: returnWave,
    consecutiveFailsOnWave: nextFails,
    enemy: spawnEnemyForWave(returnWave, weaken),
    activeBuffs: [], // 이번 런 임시 축복만 리셋
    lastBattleLog: weaken
      ? `HP 탈진! 코인·장비는 100% 보존되었고 W-${returnWave} 체크포인트로 복귀했습니다. (재정비 지원: 적 HP 완화)`
      : `HP 탈진! 코인·장비는 100% 보존되었고 W-${returnWave} 체크포인트로 복귀했습니다.`,
  };
}

/**
 * 이전 구역 파밍 후퇴 (막혔을 때 스트레스 없이 재료 파밍)
 */
export function retreatToPreviousZone(prev: RpgState): RpgState {
  const currentCp = getCheckpointForWave(prev.wave);
  const targetWave = currentCp > 1 ? currentCp - 10 : 1;
  return {
    ...prev,
    wave: targetWave,
    enemy: spawnEnemyForWave(targetWave, false),
    lastBattleLog: `W-${targetWave} 구역으로 후퇴해 재료 파밍을 시작했습니다.`,
  };
}

/**
 * 코인 유물 가챠 1회 굴리기 (10연 천장 희귀↑, 50연 천장 전설)
 */
export function rollSingleGacha(
  rpg: RpgState,
): {
  nextRpg: RpgState;
  item: GachaPullItem;
  utilityReward?: 'shield_shard' | 'defer_ticket' | 'double_booster' | 'real_reward';
} {
  const nextPityRare = rpg.gachaPityRare + 1;
  const nextPityLeg = rpg.gachaPityLegendary + 1;

  let rarity: RpgRarity;
  if (nextPityLeg >= 50) {
    rarity = 'legendary';
  } else if (nextPityRare >= 10) {
    const r = Math.random();
    rarity = r < 0.04 ? 'legendary' : r < 0.24 ? 'epic' : 'rare';
  } else {
    const r = Math.random() * 100;
    if (r < 1.2) rarity = 'legendary';
    else if (r < 6.2) rarity = 'epic';
    else if (r < 20) rarity = 'rare';
    else if (r < 50) rarity = 'uncommon';
    else rarity = 'common';
  }

  const pityRareReset = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' ? 0 : nextPityRare;
  const pityLegReset = rarity === 'legendary' ? 0 : nextPityLeg;

  const materials = { ...rpg.materials };
  const ownedEquipment: Record<string, OwnedEquipment> = { ...rpg.ownedEquipment };
  const unlockedBlueprints = [...rpg.unlockedBlueprints];
  let utilityReward: 'shield_shard' | 'defer_ticket' | 'double_booster' | 'real_reward' | undefined;

  const baseNext: RpgState = {
    ...rpg,
    gachaPityRare: pityRareReset,
    gachaPityLegendary: pityLegReset,
    totalGachaPulls: rpg.totalGachaPulls + 1,
    materials,
    ownedEquipment,
    unlockedBlueprints,
  };

  // 전설 / 영웅 / 희귀는 장비 or 설계도 중심
  const poolByRarity = EQUIPMENT_DEFS.filter((e) => e.rarity === rarity);
  if (poolByRarity.length > 0 && (rarity === 'legendary' || rarity === 'epic' || Math.random() < 0.6)) {
    const picked = poolByRarity[Math.floor(Math.random() * poolByRarity.length)];

    // 설계도 필수 장비: 가챠에서는 설계도만 지급! (고대 코어 등 재료 모아 공방에서 직접 제작)
    if (picked.requiresBlueprint) {
      if (!unlockedBlueprints.includes(picked.id) && !ownedEquipment[picked.id]) {
        unlockedBlueprints.push(picked.id);
        return {
          nextRpg: baseNext,
          item: {
            id: makeRpgId('pull'),
            kind: 'blueprint',
            rarity,
            name: `${picked.name} 설계도`,
            subtitle: '공방에서 고대 코어 등 재료를 모아 직접 제작하세요!',
            iconKey: 'mat_blueprint',
          },
        };
      }
      // 이미 설계도 해금됨 또는 장비 보유 → 아케인 가루 자동 분해
      const dustAmt = rarity === 'legendary' ? 12 : 7;
      materials.arcane_dust = (materials.arcane_dust ?? 0) + dustAmt;
      return {
        nextRpg: baseNext,
        item: {
          id: makeRpgId('pull'),
          kind: 'dust',
          rarity,
          name: `${picked.name} 설계도 (중복 분해)`,
          subtitle: `아케인 가루 +${dustAmt} 획득`,
          iconKey: 'mat_arcane_dust',
          isDuplicate: true,
          dustGained: dustAmt,
        },
      };
    }

    if (ownedEquipment[picked.id]) {
      // 중복 → 아케인 가루 자동 분해
      const dustAmt =
        rarity === 'legendary' ? 12 : rarity === 'epic' ? 7 : rarity === 'rare' ? 4 : rarity === 'uncommon' ? 2 : 1;
      materials.arcane_dust = (materials.arcane_dust ?? 0) + dustAmt;
      return {
        nextRpg: baseNext,
        item: {
          id: makeRpgId('pull'),
          kind: 'dust',
          rarity,
          name: `${picked.name} (중복 분해)`,
          subtitle: `아케인 가루 +${dustAmt} 획득`,
          iconKey: picked.iconKey,
          isDuplicate: true,
          dustGained: dustAmt,
        },
      };
    }

    ownedEquipment[picked.id] = { id: picked.id, level: 0 };
    return {
      nextRpg: baseNext,
      item: {
        id: makeRpgId('pull'),
        kind: 'equipment',
        rarity,
        name: picked.name,
        subtitle: `신규 장비 획득! 공방에서 장착·강화 가능`,
        iconKey: picked.iconKey,
      },
    };
  }

  // 그 외: 실용 아이템 또는 제작 재료 묶음
  const roll = Math.random();
  if (rarity === 'rare' && roll < 0.45) {
    utilityReward = Math.random() < 0.5 ? 'double_booster' : 'real_reward';
    return {
      nextRpg: baseNext,
      utilityReward,
      item: {
        id: makeRpgId('pull'),
        kind: 'utility',
        rarity: 'rare',
        name: utilityReward === 'double_booster' ? '더블 상자 부스터' : '현실 보상 티켓',
        subtitle: '가방에 보관되었습니다.',
        iconKey: utilityReward === 'double_booster' ? 'boost' : 'rewardCoupon',
      },
    };
  }
  if (rarity === 'uncommon' && roll < 0.35) {
    utilityReward = 'defer_ticket';
    return {
      nextRpg: baseNext,
      utilityReward,
      item: {
        id: makeRpgId('pull'),
        kind: 'utility',
        rarity: 'uncommon',
        name: '할당량 이월권',
        subtitle: '가방에 보관되었습니다.',
        iconKey: 'passCoupon',
      },
    };
  }
  if (rarity === 'common' && roll < 0.35) {
    utilityReward = 'shield_shard';
    return {
      nextRpg: baseNext,
      utilityReward,
      item: {
        id: makeRpgId('pull'),
        kind: 'utility',
        rarity: 'common',
        name: '스트릭 쉴드 파편',
        subtitle: '3개를 모으면 완제품으로 합체됩니다.',
        iconKey: 'fragment',
      },
    };
  }

  // 재료 묶음
  const matType: MaterialType =
    rarity === 'rare' ? 'sapphire_shard' : rarity === 'uncommon' ? 'arcane_dust' : 'iron_shard';
  const matAmt = rarity === 'rare' ? 2 : 3;
  materials[matType] = (materials[matType] ?? 0) + matAmt;
  const meta = MATERIAL_META[matType];

  return {
    nextRpg: baseNext,
    item: {
      id: makeRpgId('pull'),
      kind: 'material',
      rarity,
      name: `${meta.name} ×${matAmt}`,
      subtitle: '공방 재료로 저장되었습니다.',
      iconKey: meta.iconKey,
    },
  };
}
