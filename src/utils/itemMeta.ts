import type { ItemType } from '../types';

export interface ItemMeta {
  type: ItemType;
  name: string;
  shortName: string;
  description: string;
  dropRate: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  canUseDirectly: boolean;
}

export const ITEM_META: Record<ItemType, ItemMeta> = {
  shield_shard: {
    type: 'shield_shard',
    name: '1과목 스트릭 쉴드 (파편)',
    shortName: '쉴드 파편',
    description: '3개를 모으면 완제품 1개로 합체할 수 있습니다.',
    dropRate: 40,
    rarity: 'common',
    canUseDirectly: false,
  },
  defer_ticket: {
    type: 'defer_ticket',
    name: '할당량 이월권',
    shortName: '이월권',
    description: '오늘 못 한 1과목을 내일로 이월합니다. (스트릭 유지, 내일 합산)',
    dropRate: 25,
    rarity: 'uncommon',
    canUseDirectly: true,
  },
  double_booster: {
    type: 'double_booster',
    name: '더블 상자 챌린지 부스터',
    shortName: '더블 부스터',
    description: '다음 날 할당량 +10% 상향, 올클리어 시 상자 2회 오픈!',
    dropRate: 20,
    rarity: 'rare',
    canUseDirectly: true,
  },
  real_reward: {
    type: 'real_reward',
    name: '커스텀 현실 보상 티켓',
    shortName: '현실 보상권',
    description: '설정에 등록해 둔 현실 보상 중 1개를 당당하게 사용합니다.',
    dropRate: 10,
    rarity: 'rare',
    canUseDirectly: true,
  },
  shield_full: {
    type: 'shield_full',
    name: '1과목 스트릭 쉴드 (완제품)',
    shortName: '스트릭 쉴드',
    description: '특정 1과목의 오늘 할당량을 스트릭 손실 없이 방어합니다.',
    dropRate: 5,
    rarity: 'legendary',
    canUseDirectly: true,
  },
};

export const RARITY_STYLE: Record<ItemMeta['rarity'], { label: string; badgeClass: string; iconBgClass: string }> = {
  common: {
    label: '일반',
    badgeClass: 'bg-slate-900/6 text-slate-600 border-slate-900/10',
    iconBgClass: 'bg-slate-100 text-slate-700',
  },
  uncommon: {
    label: '고급',
    badgeClass: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
    iconBgClass: 'bg-sky-50 text-sky-700',
  },
  rare: {
    label: '희귀',
    badgeClass: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
    iconBgClass: 'bg-indigo-50 text-indigo-700',
  },
  legendary: {
    label: '전설',
    badgeClass: 'bg-amber-500/12 text-amber-800 border-amber-500/25',
    iconBgClass: 'bg-amber-50 text-amber-700',
  },
};
