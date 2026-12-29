import type { ItemType } from '../../types';
import badge1Img from '../../images/badge1.png';
import boostImg from '../../images/boost.png';
import boxImg from '../../images/box.png';
import fragmentImg from '../../images/fragment.png';
import passCouponImg from '../../images/passCoupon.png';
import rewardCouponImg from '../../images/rewardCoupon.png';
import shieldImg from '../../images/shield.png';

export const GAME_ASSETS = {
  badge1: badge1Img,
  box: boxImg,
  shield: shieldImg,
  fragment: fragmentImg,
  deferTicket: passCouponImg,
  doubleBooster: boostImg,
  realReward: rewardCouponImg,
} as const;

const ITEM_IMAGE_MAP: Record<ItemType, string> = {
  shield_shard: fragmentImg,
  shield_full: shieldImg,
  defer_ticket: passCouponImg,
  double_booster: boostImg,
  real_reward: rewardCouponImg,
};

interface ItemIconProps {
  type: ItemType;
  className?: string;
  strokeWidth?: number;
}

export function ItemIcon({ type, className = 'w-5 h-5' }: ItemIconProps) {
  const src = ITEM_IMAGE_MAP[type];
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className={`${className} object-contain select-none pointer-events-none scale-110`}
    />
  );
}
