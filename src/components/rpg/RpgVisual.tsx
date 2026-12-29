import { memo } from 'react';
import type { RpgIconKey, RpgRarity } from '../../types/rpg';
import { GAME_ASSETS } from '../common/ItemIcon';

import weaponSwordImg from '../../images/rpg/weapon_sword.png';
import weaponHalberdImg from '../../images/rpg/weapon_halberd.png';
import weaponDaggersImg from '../../images/rpg/weapon_daggers.png';
import weaponBowImg from '../../images/rpg/weapon_bow.png';
import weaponStaffImg from '../../images/rpg/weapon_staff.png';
import armorChestplateImg from '../../images/rpg/armor_chestplate.png';
import armorHelmImg from '../../images/rpg/armor_helm.png';
import armorCloakImg from '../../images/rpg/armor_cloak.png';
import relicGrimoireImg from '../../images/rpg/relic_grimoire.png';
import relicHourglassImg from '../../images/rpg/relic_hourglass.png';
import relicRingImg from '../../images/rpg/relic_ring.png';
import relicCrownImg from '../../images/rpg/relic_crown.png';
import matIronShardImg from '../../images/rpg/mat_iron_shard.png';
import matSapphireShardImg from '../../images/rpg/mat_sapphire_shard.png';
import matBlueprintImg from '../../images/rpg/mat_blueprint.png';
import matAncientCoreImg from '../../images/rpg/mat_ancient_core.png';
import matArcaneDustImg from '../../images/rpg/mat_arcane_dust.png';
import potionHpImg from '../../images/rpg/potion_hp.png';

import enemySlimeImg from '../../images/rpg/enemy_slime.png';
import enemyGremlinImg from '../../images/rpg/enemy_gremlin.png';
import bossPhantomImg from '../../images/rpg/boss_phantom.png';
import enemyWispImg from '../../images/rpg/enemy_wisp.png';
import enemyMimicImg from '../../images/rpg/enemy_mimic.png';
import bossSentinelImg from '../../images/rpg/boss_sentinel.png';
import enemyShadeImg from '../../images/rpg/enemy_shade.png';
import enemyColossusImg from '../../images/rpg/enemy_colossus.png';
import bossGolemImg from '../../images/rpg/boss_golem.png';

export const RPG_ASSETS: Record<RpgIconKey, string> = {
  weapon_sword: weaponSwordImg,
  weapon_halberd: weaponHalberdImg,
  weapon_daggers: weaponDaggersImg,
  weapon_bow: weaponBowImg,
  weapon_staff: weaponStaffImg,
  armor_chestplate: armorChestplateImg,
  armor_helm: armorHelmImg,
  armor_cloak: armorCloakImg,
  relic_grimoire: relicGrimoireImg,
  relic_hourglass: relicHourglassImg,
  relic_ring: relicRingImg,
  relic_crown: relicCrownImg,
  mat_iron_shard: matIronShardImg,
  mat_sapphire_shard: matSapphireShardImg,
  mat_blueprint: matBlueprintImg,
  mat_ancient_core: matAncientCoreImg,
  mat_arcane_dust: matArcaneDustImg,
  potion_hp: potionHpImg,
  badge1: GAME_ASSETS.badge1,
  box: GAME_ASSETS.box,
  shield: GAME_ASSETS.shield,
  fragment: GAME_ASSETS.fragment,
  passCoupon: GAME_ASSETS.deferTicket,
  boost: GAME_ASSETS.doubleBooster,
  rewardCoupon: GAME_ASSETS.realReward,
  enemy_slime: enemySlimeImg,
  enemy_gremlin: enemyGremlinImg,
  boss_phantom: bossPhantomImg,
  enemy_wisp: enemyWispImg,
  enemy_mimic: enemyMimicImg,
  boss_sentinel: bossSentinelImg,
  enemy_shade: enemyShadeImg,
  enemy_colossus: enemyColossusImg,
  boss_golem: bossGolemImg,
};

export function getUpgradeAuraTier(level: number): 0 | 1 | 2 | 3 | 4 {
  if (level >= 9) return 4;
  if (level >= 7) return 3;
  if (level >= 5) return 2;
  if (level >= 3) return 1;
  return 0;
}

const RARITY_BG: Record<RpgRarity, string> = {
  common: 'bg-slate-500/10',
  uncommon: 'bg-sky-500/12',
  rare: 'bg-indigo-500/14',
  epic: 'bg-purple-500/16',
  legendary: 'bg-amber-500/18',
};

interface RpgItemVisualProps {
  iconKey: RpgIconKey;
  upgradeLevel?: number;
  rarity?: RpgRarity;
  sizeClass?: string;
  showLevelBadge?: boolean;
  alt?: string;
}

const SPARK_POSITIONS: Array<{ left: string; bottom: string; delay: string; gold: boolean }> = [
  { left: '16%', bottom: '18%', delay: '0s', gold: true },
  { left: '78%', bottom: '24%', delay: '0.45s', gold: false },
  { left: '28%', bottom: '42%', delay: '0.9s', gold: false },
  { left: '66%', bottom: '14%', delay: '1.2s', gold: true },
  { left: '48%', bottom: '10%', delay: '0.6s', gold: true },
  { left: '84%', bottom: '46%', delay: '1.45s', gold: false },
];

export const RpgItemVisual = memo(function RpgItemVisual({
  iconKey,
  upgradeLevel = 0,
  rarity = 'common',
  sizeClass = 'w-14 h-14',
  showLevelBadge = false,
  alt = '',
}: RpgItemVisualProps) {
  const tier = getUpgradeAuraTier(upgradeLevel);
  const src = RPG_ASSETS[iconKey];
  const sparkCount = tier >= 4 ? 6 : tier >= 3 ? 4 : 0;

  return (
    <div
      className={`relative ${sizeClass} rounded-[16px] flex items-center justify-center p-1.5 shrink-0 ${RARITY_BG[rarity]} ${
        tier > 0 ? `rpg-slot-tier-${tier}` : ''
      }`}
    >
      {/* +7~+10 GPU 친화적 블룸(transform/opacity 전용) & +9~+10 회전 광선 */}
      {tier >= 3 && (
        <div
          className={`rpg-mythic-bloom ${tier === 3 ? 'rpg-mythic-bloom-gold' : ''}`}
          aria-hidden="true"
        />
      )}
      {tier >= 4 && <div className="rpg-sunburst-layer" aria-hidden="true" />}

      {/* +7~+10 회전 콘ic 그라데이션 테두리 */}
      {tier >= 3 && (
        <div
          className={`rpg-mythic-ring ${tier >= 4 ? 'rpg-mythic-ring-max' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* +5~+10 광택 스윕 */}
      {tier >= 2 && (
        <div
          className={`rpg-sheen-layer ${tier >= 4 ? 'rpg-sheen-fast' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* +7~+10 떠오르는 에너지 스파크 */}
      {sparkCount > 0 &&
        SPARK_POSITIONS.slice(0, sparkCount).map((sp, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`rpg-spark ${sp.gold ? 'rpg-spark-gold' : 'rpg-spark-cyan'}`}
            style={{
              left: sp.left,
              bottom: sp.bottom,
              animationDelay: sp.delay,
            }}
          />
        ))}

      <img
        src={src}
        alt={alt}
        draggable={false}
        decoding="async"
        className={`w-full h-full object-contain select-none pointer-events-none relative z-10 rpg-upgrade-img-${tier}`}
      />

      {showLevelBadge && upgradeLevel > 0 && (
        <span
          className={`absolute -top-1.5 -right-1.5 z-20 px-1.5 h-[19px] rounded-full text-[10px] font-extrabold tabular-nums flex items-center justify-center ${
            tier >= 4
              ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.95)]'
              : tier >= 3
                ? 'bg-amber-500 text-white shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                : tier >= 2
                  ? 'bg-indigo-600 text-white shadow-[0_0_6px_rgba(99,102,241,0.65)]'
                  : 'bg-sky-600 text-white shadow-sm'
          }`}
        >
          +{upgradeLevel}
        </span>
      )}
    </div>
  );
});
