import { memo, useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Flame,
  Gift,
  Heart,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { BattleHitFeedback, RpgState } from '../../types/rpg';
import { ENEMY_MAP, EQUIPMENT_MAP, RUN_BUFF_DEFS } from '../../utils/rpgData';
import {
  computeTotalStats,
  getRankTier,
  getZoneInfo,
  xpNeededForLevel,
} from '../../utils/rpgEngine';
import { RPG_ASSETS, RpgItemVisual } from './RpgVisual';

interface WaveBattleBannerProps {
  rpg: RpgState;
  hitFeedback: BattleHitFeedback | null;
  acwrOptimal: boolean;
  onOpenRewards: () => void;
  onOpenRulebook: () => void;
  onUsePotion: () => void;
  onRetreatZone: () => void;
}

export const WaveBattleBanner = memo(function WaveBattleBanner({
  rpg,
  hitFeedback,
  acwrOptimal,
  onOpenRewards,
  onOpenRulebook,
  onUsePotion,
  onRetreatZone,
}: WaveBattleBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeHit, setActiveHit] = useState<BattleHitFeedback | null>(null);

  useEffect(() => {
    if (!hitFeedback) return;
    setActiveHit(hitFeedback);
    const timer = window.setTimeout(() => setActiveHit(null), 1150);
    return () => window.clearTimeout(timer);
  }, [hitFeedback?.id]);

  const enemyDef = ENEMY_MAP[rpg.enemy.defId];
  const zoneInfo = getZoneInfo(rpg.wave);
  const rankTier = getRankTier(rpg.level);
  const stats = computeTotalStats(rpg);
  const enemyHpPct =
    rpg.enemy.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((rpg.enemy.currentHp / rpg.enemy.maxHp) * 100))) : 0;
  const playerHpPct =
    rpg.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((rpg.hp / rpg.maxHp) * 100))) : 0;
  const xpNeed = xpNeededForLevel(rpg.level);
  const xpPct = Math.min(100, Math.round((rpg.xp / xpNeed) * 100));
  const pendingCount = rpg.pendingRewards.length;

  return (
    <section className="surface-card rounded-[24px] p-4 relative overflow-hidden">
      {/* 상단 메타 바 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
              rpg.enemy.isBoss
                ? 'bg-amber-500/18 text-amber-700 dark:text-amber-300'
                : rpg.enemy.isElite
                  ? 'bg-indigo-500/16 text-indigo-700 dark:text-indigo-300'
                  : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            W-{rpg.wave}
            {rpg.enemy.isBoss ? ' BOSS' : rpg.enemy.isElite ? ' ELITE' : ''}
          </span>
          <span className="text-[12px] font-semibold text-[var(--label-secondary)] truncate">
            {zoneInfo.name}
          </span>
          {acwrOptimal && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--system-green-soft)] text-[var(--system-green)] text-[10.5px] font-semibold">
              ACWR 최적 +15%
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenRulebook}
            aria-label="RPG 룰북 열기"
            title="룰북 보기"
            className="btn-press hover-tint h-7 px-2 rounded-full text-[11.5px] font-semibold text-[var(--label-secondary)] inline-flex items-center gap-1 bg-[var(--surface-secondary)]"
          >
            <BookOpen className="w-3.5 h-3.5" strokeWidth={2.1} />
            룰북
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label="전투 상세 펼치기"
            className="btn-press hover-tint w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-secondary)]"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
              strokeWidth={2.2}
            />
          </button>
        </div>
      </div>

      {/* 메인 적 1대1 대치 영역 */}
      <div className="mt-3 flex items-center gap-3.5">
        <div className="relative w-20 h-20 rounded-[18px] surface-inset flex items-center justify-center p-1.5 shrink-0">
          <img
            src={RPG_ASSETS[enemyDef?.iconKey ?? 'enemy_slime']}
            alt={enemyDef?.name ?? '적'}
            draggable={false}
            decoding="async"
            className={`w-full h-full object-contain select-none pointer-events-none ${
              activeHit ? 'animate-rpg-hit' : 'animate-rpg-float'
            }`}
          />
          {activeHit && (
            <div
              key={activeHit.id}
              className={`animate-rpg-dmg absolute -top-2 left-1/2 z-30 whitespace-nowrap px-2 py-0.5 rounded-full text-[12px] font-extrabold shadow-md pointer-events-none ${
                activeHit.isOverdrive
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                  : activeHit.isCrit
                    ? 'bg-[var(--system-orange)] text-white'
                    : 'bg-[var(--accent)] text-white'
              }`}
            >
              {activeHit.isOverdrive ? 'OVERDRIVE! ' : activeHit.isCrit ? 'CRIT! ' : ''}-{activeHit.damage}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[16px] font-bold tracking-[-0.01em] text-[var(--label-primary)] truncate">
              {enemyDef?.name ?? '미지의 적'}
            </h3>
            <span className="text-[12px] font-semibold text-[var(--label-secondary)] tabular-nums shrink-0">
              {rpg.enemy.currentHp} / {rpg.enemy.maxHp}
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--label-tertiary)] truncate mt-0.5">
            {enemyDef?.flavorLine ?? '공부로 적을 공격하세요!'}
          </p>

          {/* 적 HP 바 */}
          <div className="mt-2 h-2.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${enemyHpPct}%`,
                backgroundColor: rpg.enemy.isBoss
                  ? 'var(--system-orange)'
                  : rpg.enemy.isElite
                    ? 'var(--system-indigo)'
                    : 'var(--system-red)',
                transitionTimingFunction: 'var(--ease-apple-out)',
              }}
            />
          </div>

          {/* 내 상태 미니 바 (Lv · HP · XP) */}
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] font-semibold tabular-nums">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[var(--label-primary)] shrink-0">
                Lv.{rpg.level}
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--system-green)]">
                <Heart className="w-3 h-3 fill-current" />
                {rpg.hp}/{rpg.maxHp}
              </span>
              <span className="text-[var(--label-tertiary)] truncate hidden sm:inline">
                {rankTier.title}
              </span>
            </div>
            <span className="text-[var(--label-tertiary)] shrink-0">
              XP {xpPct}%
            </span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            <div className="h-1.5 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${playerHpPct}%`,
                  backgroundColor: playerHpPct <= 30 ? 'var(--system-red)' : 'var(--system-green)',
                }}
              />
            </div>
            <div className="h-1.5 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300 bg-[var(--accent)]"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 보류된 3택 1 보상 버튼 / 포션 빠른 사용 */}
      {(pendingCount > 0 || (rpg.hp < rpg.maxHp && rpg.hpPotions > 0)) && (
        <div className="mt-3 flex items-center gap-2">
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onOpenRewards}
              className="btn-press hover-accent flex-1 h-10 rounded-[14px] bg-[var(--accent)] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Gift className="w-4 h-4" strokeWidth={2.2} />
              처치 보상 3택 1 고르기 ({pendingCount})
            </button>
          )}
          {rpg.hp < rpg.maxHp && rpg.hpPotions > 0 && (
            <button
              type="button"
              onClick={onUsePotion}
              className="btn-press h-10 px-3 rounded-[14px] bg-[var(--system-green-soft)] text-[var(--system-green)] text-[12.5px] font-semibold flex items-center gap-1 shrink-0"
            >
              <Heart className="w-3.5 h-3.5" strokeWidth={2.3} />
              포션 ({rpg.hpPotions})
            </button>
          )}
        </div>
      )}

      {/* 펼쳤을 때: 장착 장비 · 스탯 · 활성 축복 · 이전 구역 파밍 */}
      {expanded && (
        <div className="mt-3.5 pt-3.5 border-t border-[var(--separator)] space-y-3">
          {rpg.lastBattleLog && (
            <p className="text-[12px] text-[var(--label-secondary)] surface-inset rounded-[12px] px-3 py-2">
              {rpg.lastBattleLog}
            </p>
          )}

          {/* 스탯 4종 */}
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="surface-inset rounded-[12px] py-2">
              <div className="text-[10px] font-semibold text-[var(--label-tertiary)]">STR 화력</div>
              <div className="text-[14px] font-bold text-[var(--label-primary)] tabular-nums">{stats.str}</div>
            </div>
            <div className="surface-inset rounded-[12px] py-2">
              <div className="text-[10px] font-semibold text-[var(--label-tertiary)]">INT 지성</div>
              <div className="text-[14px] font-bold text-[var(--label-primary)] tabular-nums">{stats.int}</div>
            </div>
            <div className="surface-inset rounded-[12px] py-2">
              <div className="text-[10px] font-semibold text-[var(--label-tertiary)]">CON 인내</div>
              <div className="text-[14px] font-bold text-[var(--label-primary)] tabular-nums">{stats.con}</div>
            </div>
            <div className="surface-inset rounded-[12px] py-2">
              <div className="text-[10px] font-semibold text-[var(--label-tertiary)]">PER 통찰</div>
              <div className="text-[14px] font-bold text-[var(--label-primary)] tabular-nums">{stats.per}</div>
            </div>
          </div>

          {/* 장착 장비 3슬롯 */}
          <div className="grid grid-cols-3 gap-2">
            {(['weapon', 'armor', 'relic'] as const).map((slot) => {
              const id = rpg.equipped[slot];
              const def = id ? EQUIPMENT_MAP[id] : null;
              const owned = id ? rpg.ownedEquipment[id] : null;
              const slotLabel = slot === 'weapon' ? '무기' : slot === 'armor' ? '방어구' : '성물';
              return (
                <div
                  key={slot}
                  className="surface-inset rounded-[14px] p-2 flex flex-col items-center text-center gap-1"
                >
                  {def && owned ? (
                    <>
                      <RpgItemVisual
                        iconKey={def.iconKey}
                        upgradeLevel={owned.level}
                        rarity={def.rarity}
                        sizeClass="w-11 h-11"
                        showLevelBadge
                      />
                      <span className="text-[11px] font-semibold text-[var(--label-primary)] truncate w-full">
                        {def.name}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="w-11 h-11 rounded-[12px] bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--label-tertiary)]">
                        {slot === 'weapon' ? (
                          <Swords className="w-4 h-4" />
                        ) : slot === 'armor' ? (
                          <Shield className="w-4 h-4" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[var(--label-tertiary)]">
                        {slotLabel} 비어있음
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* 이번 런 축복 */}
          {rpg.activeBuffs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {rpg.activeBuffs.map((buffId) => {
                const b = RUN_BUFF_DEFS[buffId];
                return (
                  <span
                    key={buffId}
                    title={b.description}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--system-indigo-soft)] text-[var(--system-indigo)] text-[11px] font-semibold"
                  >
                    <Flame className="w-3 h-3" strokeWidth={2.2} />
                    {b.name}
                  </span>
                );
              })}
            </div>
          )}

          {/* 체크포인트 / 파밍 후퇴 */}
          <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--label-secondary)]">
            <span className="tabular-nums">
              최고 W-{rpg.highestWave} · 체크포인트 W-{rpg.checkpointWave} · 인벤세이브 ON
            </span>
            {rpg.wave > 1 && (
              <button
                type="button"
                onClick={onRetreatZone}
                className="btn-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] font-semibold shrink-0"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={2.2} />
                이전 구역 파밍
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
