import type {
  EnchantDef,
  EnchantId,
  EnemyDef,
  EquipmentDef,
  MaterialType,
  RpgIconKey,
  RpgRarity,
  RunBuffDef,
  RunBuffId,
} from '../types/rpg';

export const RPG_RARITY_META: Record<
  RpgRarity,
  { label: string; color: string; badgeClass: string; borderClass: string }
> = {
  common: {
    label: '일반',
    color: '#64748b',
    badgeClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20',
    borderClass: 'border-slate-400/30',
  },
  uncommon: {
    label: '고급',
    color: '#0284c7',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    borderClass: 'border-sky-400/40',
  },
  rare: {
    label: '희귀',
    color: '#4f46e5',
    badgeClass: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
    borderClass: 'border-indigo-400/45',
  },
  epic: {
    label: '영웅',
    color: '#9333ea',
    badgeClass: 'bg-purple-500/14 text-purple-700 dark:text-purple-300 border-purple-500/30',
    borderClass: 'border-purple-400/50',
  },
  legendary: {
    label: '전설',
    color: '#d97706',
    badgeClass: 'bg-amber-500/16 text-amber-700 dark:text-amber-300 border-amber-500/35',
    borderClass: 'border-amber-400/60',
  },
};

export const MATERIAL_META: Record<
  MaterialType,
  { name: string; shortName: string; description: string; iconKey: RpgIconKey; rarity: RpgRarity }
> = {
  iron_shard: {
    name: '아케인 철편',
    shortName: '철편',
    description: '일반 웨이브 적에게서 얻는 기본 제련 재료입니다.',
    iconKey: 'mat_iron_shard',
    rarity: 'common',
  },
  sapphire_shard: {
    name: '사파이어 결정',
    shortName: '사파이어',
    description: '엘리트·보스 및 고급 보상에서 얻는 희귀 강화 재료입니다.',
    iconKey: 'mat_sapphire_shard',
    rarity: 'rare',
  },
  ancient_core: {
    name: '고대 보스 코어',
    shortName: '고대 코어',
    description: '10웨이브 보스를 쓰러뜨려 얻는 최상위 돌파 핵입니다.',
    iconKey: 'mat_ancient_core',
    rarity: 'legendary',
  },
  arcane_dust: {
    name: '아케인 가루',
    shortName: '아케인 가루',
    description: '가챠 중복 장비가 자동 분해되어 쌓이는 연성 촉매입니다.',
    iconKey: 'mat_arcane_dust',
    rarity: 'uncommon',
  },
};

export const ALL_MATERIAL_TYPES: MaterialType[] = [
  'iron_shard',
  'sapphire_shard',
  'ancient_core',
  'arcane_dust',
];

export const ZONES: Record<1 | 2 | 3, { name: string; subtitle: string }> = {
  1: { name: '제1구역 · 미루기의 회랑', subtitle: '시작을 가로막는 나태의 환영들' },
  2: { name: '제2구역 · 잡념의 도서관', subtitle: '집중을 흩뜨리는 소음과 알림의 수호자' },
  3: { name: '제3구역 · 피로의 심연', subtitle: '체력과 기억을 시험하는 심연의 거신' },
};

export const ENEMY_DEFS: EnemyDef[] = [
  // Zone 1
  {
    id: 'slime_sloth',
    name: '나태 결정 슬라임',
    zone: 1,
    tier: 'normal',
    iconKey: 'enemy_slime',
    flavorLine: '“5분만 더 쉬다 펼치자...”',
    baseHp: 60,
    baseAtk: 12,
  },
  {
    id: 'gremlin_clock',
    name: '태엽 딴짓 임프',
    zone: 1,
    tier: 'elite',
    iconKey: 'enemy_gremlin',
    flavorLine: '“시계만 자꾸 보게 될 걸?”',
    baseHp: 95,
    baseAtk: 15,
  },
  {
    id: 'boss_phantom',
    name: '내일의 유령',
    zone: 1,
    tier: 'boss',
    iconKey: 'boss_phantom',
    flavorLine: '“내일 몰아서 해도 괜찮잖아.”',
    baseHp: 180,
    baseAtk: 18,
  },

  // Zone 2
  {
    id: 'wisp_whisper',
    name: '잡념의 도깨비불',
    zone: 2,
    tier: 'normal',
    iconKey: 'enemy_wisp',
    flavorLine: '“방금 머릿속에 스친 그거 검색해 봐.”',
    baseHp: 90,
    baseAtk: 14,
  },
  {
    id: 'mimic_ink',
    name: '잉크 미믹 마도서',
    zone: 2,
    tier: 'elite',
    iconKey: 'enemy_mimic',
    flavorLine: '“눈으로만 읽고 넘기면 편해.”',
    baseHp: 135,
    baseAtk: 17,
  },
  {
    id: 'boss_sentinel',
    name: '알림의 파수꾼',
    zone: 2,
    tier: 'boss',
    iconKey: 'boss_sentinel',
    flavorLine: '“휴대폰 화면이 방금 반짝였는데?”',
    baseHp: 250,
    baseAtk: 21,
  },

  // Zone 3
  {
    id: 'shade_drowsy',
    name: '졸음의 그림자',
    zone: 3,
    tier: 'normal',
    iconKey: 'enemy_shade',
    flavorLine: '“눈꺼풀이 슬슬 무거워지지...”',
    baseHp: 125,
    baseAtk: 16,
  },
  {
    id: 'colossus_rust',
    name: '권태의 강철갑주',
    zone: 3,
    tier: 'elite',
    iconKey: 'enemy_colossus',
    flavorLine: '“어차피 해도 안 오를걸?”',
    baseHp: 185,
    baseAtk: 20,
  },
  {
    id: 'boss_golem',
    name: '망각의 골렘',
    zone: 3,
    tier: 'boss',
    iconKey: 'boss_golem',
    flavorLine: '“어제 외운 공식, 아직 기억나나?”',
    baseHp: 340,
    baseAtk: 24,
  },
];

export const ENEMY_MAP: Record<string, EnemyDef> = Object.fromEntries(
  ENEMY_DEFS.map((e) => [e.id, e]),
);

export const EQUIPMENT_DEFS: EquipmentDef[] = [
  // Weapons (4)
  {
    id: 'wpn_iron_blade',
    name: '수련생의 강철검',
    slot: 'weapon',
    rarity: 'common',
    iconKey: 'weapon_sword',
    baseStats: { str: 4, int: 0, con: 0, per: 1 },
    perLevelStats: { str: 2, int: 0, con: 0, per: 0.4 },
    description: '꾸준한 기본기로 적을 베어내는 입문용 아케인 블레이드.',
    craftCost: { coins: 40, materials: { iron_shard: 3 } },
  },
  {
    id: 'wpn_twin_daggers',
    name: '속도의 사파이어 쌍검',
    slot: 'weapon',
    rarity: 'uncommon',
    iconKey: 'weapon_daggers',
    baseStats: { str: 6, int: 1, con: 0, per: 4 },
    perLevelStats: { str: 2.5, int: 0.5, con: 0, per: 1 },
    description: '빠른 문제 풀이에 반응해 치명타 확률을 끌어올리는 쌍검.',
    passiveLabel: '치명타 특화',
    craftCost: { coins: 90, materials: { iron_shard: 5, sapphire_shard: 2 } },
  },
  {
    id: 'wpn_arcane_halberd',
    name: '집중의 아케인 미늘창',
    slot: 'weapon',
    rarity: 'rare',
    iconKey: 'weapon_halberd',
    baseStats: { str: 10, int: 3, con: 1, per: 2 },
    perLevelStats: { str: 3.5, int: 1, con: 0.5, per: 0.5 },
    description: '순공 타이머와 과목 완료 일격을 묵직하게 증폭하는 장창.',
    passiveLabel: '타이머 강타 +15%',
    craftCost: { coins: 180, materials: { iron_shard: 8, sapphire_shard: 5 } },
  },
  {
    id: 'wpn_crystal_bow',
    name: '사파이어 아케인 궁',
    slot: 'weapon',
    rarity: 'uncommon',
    iconKey: 'weapon_bow',
    baseStats: { str: 5, int: 2, con: 0, per: 5 },
    perLevelStats: { str: 2, int: 0.8, con: 0, per: 1.2 },
    description: '멀리서도 집중력을 꿰뚫는 탄력 있는 크리스탈 활.',
    passiveLabel: '치명타 · 코인 보정',
    craftCost: { coins: 95, materials: { iron_shard: 5, sapphire_shard: 2 } },
  },
  {
    id: 'wpn_starlight_staff',
    name: '별빛 현자의 지팡이',
    slot: 'weapon',
    rarity: 'epic',
    iconKey: 'weapon_staff',
    baseStats: { str: 11, int: 10, con: 1, per: 4 },
    perLevelStats: { str: 3.5, int: 2.5, con: 0.5, per: 1 },
    description: '강력한 마력과 높은 XP 효율을 동시에 끌어올리는 지팡이.',
    passiveLabel: 'XP · 타이머 공격 상승',
    requiresBlueprint: true,
    craftCost: { coins: 290, materials: { sapphire_shard: 8, ancient_core: 2, arcane_dust: 5 } },
  },
  {
    id: 'wpn_starlight_quill',
    name: '성좌의 만년필 성검',
    slot: 'weapon',
    rarity: 'legendary',
    iconKey: 'weapon_sword',
    baseStats: { str: 18, int: 6, con: 2, per: 6 },
    perLevelStats: { str: 5, int: 1.5, con: 0.5, per: 1.5 },
    description: '전설 등급 설계도로만 제작 가능한 최상위 사파이어 결정 성검.',
    passiveLabel: '모든 공격 +20% · 크리 배율↑',
    requiresBlueprint: true,
    craftCost: { coins: 420, materials: { sapphire_shard: 12, ancient_core: 3, arcane_dust: 6 } },
  },

  // Armor (3)
  {
    id: 'arm_iron_plate',
    name: '강철 의지 흉갑',
    slot: 'armor',
    rarity: 'common',
    iconKey: 'armor_chestplate',
    baseStats: { str: 0, int: 0, con: 5, per: 0 },
    perLevelStats: { str: 0, int: 0, con: 2, per: 0 },
    description: '새벽 5시 반격 피해를 든든하게 줄여주는 기본 흉갑.',
    craftCost: { coins: 40, materials: { iron_shard: 3 } },
  },
  {
    id: 'arm_aegis_plate',
    name: '이지스 사파이어 갑주',
    slot: 'armor',
    rarity: 'rare',
    iconKey: 'shield',
    baseStats: { str: 2, int: 2, con: 10, per: 1 },
    perLevelStats: { str: 0.5, int: 0.5, con: 3, per: 0.5 },
    description: '최대 체력을 크게 높이고 미완료 반격을 강하게 버텨냅니다.',
    passiveLabel: '최대 HP 크게 증가',
    craftCost: { coins: 170, materials: { iron_shard: 7, sapphire_shard: 4 } },
  },
  {
    id: 'arm_arcane_cloak',
    name: '성운의 수호 망토',
    slot: 'armor',
    rarity: 'uncommon',
    iconKey: 'armor_cloak',
    baseStats: { str: 1, int: 2, con: 6, per: 2 },
    perLevelStats: { str: 0.3, int: 0.6, con: 2.2, per: 0.5 },
    description: '피로 반격을 흘려보내고 체력과 지성을 보완하는 망토.',
    craftCost: { coins: 85, materials: { iron_shard: 5, sapphire_shard: 1 } },
  },
  {
    id: 'arm_knight_helm',
    name: '아케인 기사 투구',
    slot: 'armor',
    rarity: 'rare',
    iconKey: 'armor_helm',
    baseStats: { str: 3, int: 1, con: 11, per: 2 },
    perLevelStats: { str: 0.8, int: 0.3, con: 3, per: 0.5 },
    description: '날개 장식 투구가 새벽의 피격을 단단히 막아냅니다.',
    passiveLabel: '방어 · 공격 균형형',
    craftCost: { coins: 185, materials: { iron_shard: 8, sapphire_shard: 4 } },
  },
  {
    id: 'arm_eternal_bulwark',
    name: '불굴의 성채 갑주',
    slot: 'armor',
    rarity: 'epic',
    iconKey: 'armor_chestplate',
    baseStats: { str: 4, int: 3, con: 15, per: 2 },
    perLevelStats: { str: 1, int: 1, con: 4, per: 0.5 },
    description: '오랜 스트릭을 지켜내는 영웅 등급 아케인 플레이트 아머.',
    passiveLabel: '피격 경감 극대화',
    requiresBlueprint: true,
    craftCost: { coins: 300, materials: { iron_shard: 10, sapphire_shard: 8, ancient_core: 2 } },
  },

  // Relics (3)
  {
    id: 'rel_rune_grimoire',
    name: '룬 각인 마도서',
    slot: 'relic',
    rarity: 'uncommon',
    iconKey: 'relic_grimoire',
    baseStats: { str: 1, int: 6, con: 0, per: 3 },
    perLevelStats: { str: 0.5, int: 2.5, con: 0, per: 0.8 },
    description: '학습 경험치와 코인 획득 효율을 고르게 올려주는 마도서.',
    passiveLabel: 'XP 획득량 특화',
    craftCost: { coins: 85, materials: { iron_shard: 4, sapphire_shard: 2 } },
  },
  {
    id: 'rel_chrono_glass',
    name: '별빛 모래시계',
    slot: 'relic',
    rarity: 'epic',
    iconKey: 'relic_hourglass',
    baseStats: { str: 4, int: 9, con: 2, per: 6 },
    perLevelStats: { str: 1, int: 3, con: 0.5, per: 1.5 },
    description: '순공 타이머의 흐름을 아케인 화력으로 치환하는 영웅 성물.',
    passiveLabel: '25분 필살기 데미지 +25%',
    craftCost: { coins: 260, materials: { sapphire_shard: 7, ancient_core: 1, arcane_dust: 4 } },
  },
  {
    id: 'rel_sapphire_ring',
    name: '사파이어 인장 반지',
    slot: 'relic',
    rarity: 'common',
    iconKey: 'relic_ring',
    baseStats: { str: 2, int: 2, con: 1, per: 3 },
    perLevelStats: { str: 0.6, int: 0.8, con: 0.3, per: 1 },
    description: '부담 없이 끼고 치명타와 코인을 챙기는 입문용 성물.',
    craftCost: { coins: 45, materials: { iron_shard: 3 } },
  },
  {
    id: 'rel_sovereign_crown',
    name: '군주의 사파이어 왕관',
    slot: 'relic',
    rarity: 'legendary',
    iconKey: 'relic_crown',
    baseStats: { str: 10, int: 10, con: 8, per: 12 },
    perLevelStats: { str: 2.5, int: 2.8, con: 2, per: 2.8 },
    description: '최고 웨이브 정복자를 상징하는 전설의 왕관. 설계도와 고대 코어가 필요합니다.',
    passiveLabel: '전 능력치 극대화',
    requiresBlueprint: true,
    craftCost: { coins: 480, materials: { sapphire_shard: 14, ancient_core: 3, arcane_dust: 10 } },
  },
  {
    id: 'rel_sovereign_crest',
    name: '아케인 랭커 문장',
    slot: 'relic',
    rarity: 'legendary',
    iconKey: 'badge1',
    baseStats: { str: 8, int: 12, con: 6, per: 10 },
    perLevelStats: { str: 2, int: 3.5, con: 1.5, per: 2.5 },
    description: '모든 능력치를 끌어올리는 전설의 수호 문장.',
    passiveLabel: '전 능력치 + 코인/드랍 보정',
    requiresBlueprint: true,
    craftCost: { coins: 450, materials: { sapphire_shard: 12, ancient_core: 3, arcane_dust: 8 } },
  },
];

export const EQUIPMENT_MAP: Record<string, EquipmentDef> = Object.fromEntries(
  EQUIPMENT_DEFS.map((eq) => [eq.id, eq]),
);

export const RUN_BUFF_DEFS: Record<RunBuffId, RunBuffDef> = {
  focus_prism: {
    id: 'focus_prism',
    name: '집중의 프리즘',
    description: '순공 타이머 공격·필살기 데미지 +35%',
    iconKey: 'relic_hourglass',
    rarity: 'rare',
  },
  chain_ink: {
    id: 'chain_ink',
    name: '연쇄 잉크',
    description: '모든 공격 치명타 확률 +15%',
    iconKey: 'weapon_daggers',
    rarity: 'uncommon',
  },
  steady_heart: {
    id: 'steady_heart',
    name: '절제된 심박',
    description: '새벽 5시 미완료 반격 피해 -30%',
    iconKey: 'shield',
    rarity: 'rare',
  },
  lecture_heal: {
    id: 'lecture_heal',
    name: '지식의 치유',
    description: '과목 완료 시 HP +8 회복',
    iconKey: 'potion_hp',
    rarity: 'uncommon',
  },
  coin_magnet: {
    id: 'coin_magnet',
    name: '아케인 자석',
    description: '적 처치 시 추가 보너스 코인 +12',
    iconKey: 'box',
    rarity: 'uncommon',
  },
  crit_edge: {
    id: 'crit_edge',
    name: '사파이어 예리함',
    description: '기본 공격력 +20% (이번 런 유지)',
    iconKey: 'weapon_sword',
    rarity: 'rare',
  },
};

export const ALL_RUN_BUFF_IDS: RunBuffId[] = Object.keys(RUN_BUFF_DEFS) as RunBuffId[];

export const ENCHANT_DEFS: Record<EnchantId, EnchantDef> = {
  sharpness: {
    id: 'sharpness',
    name: '날카로움',
    maxLevel: 5,
    effectPerLevel: '공격력 +4%/Lv',
    badgeClass: 'bg-violet-500/16 text-violet-700 dark:text-violet-300 border-violet-500/30',
  },
  smite: {
    id: 'smite',
    name: '강타',
    maxLevel: 5,
    effectPerLevel: '보스·엘리트 +6%/Lv',
    badgeClass: 'bg-amber-500/16 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  fire_aspect: {
    id: 'fire_aspect',
    name: '발화',
    maxLevel: 5,
    effectPerLevel: '추가 화상 +4/Lv',
    badgeClass: 'bg-orange-500/16 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  infinity: {
    id: 'infinity',
    name: '무한',
    maxLevel: 5,
    effectPerLevel: '타이머 공격 +6%/Lv',
    badgeClass: 'bg-cyan-500/16 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  },
  unbreaking: {
    id: 'unbreaking',
    name: '내구성',
    maxLevel: 5,
    effectPerLevel: '반격 피해 -5%/Lv',
    badgeClass: 'bg-slate-500/16 text-slate-700 dark:text-slate-200 border-slate-500/30',
  },
  looting: {
    id: 'looting',
    name: '약탈',
    maxLevel: 5,
    effectPerLevel: '처치 코인 +3/Lv',
    badgeClass: 'bg-yellow-500/16 text-yellow-700 dark:text-yellow-300 border-yellow-500/30',
  },
  mending: {
    id: 'mending',
    name: '수선',
    maxLevel: 5,
    effectPerLevel: '과목 완료 HP +2/Lv',
    badgeClass: 'bg-emerald-500/16 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  efficiency: {
    id: 'efficiency',
    name: '효율',
    maxLevel: 5,
    effectPerLevel: '경험치 +5%/Lv',
    badgeClass: 'bg-indigo-500/16 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
};

export const ALL_ENCHANT_IDS: EnchantId[] = Object.keys(ENCHANT_DEFS) as EnchantId[];
export const ENCHANT_COIN_COST = 350;
export const ENCHANT_DUST_COST = 12;
export const ENCHANT_CORE_COST = 1;

export function formatRomanNumeral(num: number): string {
  if (num === 1) return 'I';
  if (num === 2) return 'II';
  if (num === 3) return 'III';
  if (num === 4) return 'IV';
  return 'V';
}

export const GACHA_SINGLE_COST = 120;
export const GACHA_TEN_COST = 1080;
export const POTION_SHOP_COST = 60;
export const SHIELD_SHARD_SHOP_COST = 90;
export const DEFER_TICKET_SHOP_COST = 180;
export const MAX_EQUIPMENT_LEVEL = 10;
