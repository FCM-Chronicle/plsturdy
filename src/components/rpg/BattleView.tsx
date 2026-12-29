import { memo, useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Flame,
  Gift,
  Hammer,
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
import { RewardChoiceModal } from './RewardChoiceModal';
import { RulebookModal } from './RulebookModal';

interface BattleViewProps {
  rpg: RpgState;
  hitFeedback: BattleHitFeedback | null;
  acwrOptimal: boolean;
  onClaimRpgReward: (choiceId: string, optionId: string) => { ok: boolean; message: string };
  onUseHpPotion: () => { ok: boolean; message: string };
  onRetreatRpgZone: () => { ok: boolean; message: string };
  onMarkRulebookSeen: () => void;
  onGoForge: () => void;
  onToast: (message: string) => void;
}

export const BattleView = memo(function BattleView({
  rpg,
  hitFeedback,
  acwrOptimal,
  onClaimRpgReward,
  onUseHpPotion,
  onRetreatRpgZone,
  onMarkRulebookSeen,
  onGoForge,
  onToast,
}: BattleViewProps) {
  const [rewardModalOpen, setRewardModalOpen] = useState(false);
  const [rulebookOpen, setRulebookOpen] = useState(() => !rpg.rulebookSeen);
  const [activeHit, setActiveHit] = useState<BattleHitFeedback | null>(null);

  useEffect(() => {
    if (!hitFeedback) return;
    setActiveHit(hitFeedback);
    const timer = window.setTimeout(() => setActiveHit(null), 1150);
    return () => window.clearTimeout(timer);
  }, [hitFeedback?.id]);

  const handleCloseRulebook = useCallback(() => {
    setRulebookOpen(false);
    onMarkRulebookSeen();
  }, [onMarkRulebookSeen]);

  const enemyDef = ENEMY_MAP[rpg.enemy.defId];
  const zoneInfo = getZoneInfo(rpg.wave);
  const rankTier = getRankTier(rpg.level);
  const stats = computeTotalStats(rpg);

  const enemyHpPct =
    rpg.enemy.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((rpg.enemy.currentHp / rpg.enemy.maxHp) * 100)))
      : 0;
  const playerHpPct =
    rpg.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((rpg.hp / rpg.maxHp) * 100)))
      : 0;
  const xpNeed = xpNeededForLevel(rpg.level);
  const xpPct = Math.min(100, Math.round((rpg.xp / xpNeed) * 100));
  const pendingCount = rpg.pendingRewards.length;
  const firstReward = pendingCount > 0 ? rpg.pendingRewards[0] : null;

  return (
    <div className="space-y-4">
      {/* 메인 아레나 카드 */}
      <section className="surface-card rounded-[28px] p-5 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-bold tabular-nums ${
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
            <span className="text-[12.5px] font-semibold text-[var(--label-secondary)] truncate">
              {zoneInfo.name}
            </span>
            {acwrOptimal && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--system-green-soft)] text-[var(--system-green)] text-[10.5px] font-semibold">
                ACWR +15%
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setRulebookOpen(true)}
            className="btn-press hover-tint h-8 px-2.5 rounded-full text-[12px] font-semibold text-[var(--label-secondary)] inline-flex items-center gap-1 bg-[var(--surface-secondary)] shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" strokeWidth={2.1} />
            가이드
          </button>
        </div>

        {/* 큰 적 일러스트 & HP 바 */}
        <div className="mt-5 flex flex-col items-center text-center">
          <div className="relative w-36 h-36 rounded-[28px] surface-inset flex items-center justify-center p-3">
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
                className={`animate-rpg-dmg absolute -top-2 left-1/2 z-30 whitespace-nowrap px-2.5 py-1 rounded-full text-[13px] font-extrabold shadow-md pointer-events-none ${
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

          <h2 className="mt-3.5 text-[21px] font-bold tracking-[-0.02em] text-[var(--label-primary)]">
            {enemyDef?.name ?? '미지의 적'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--label-tertiary)]">
            {enemyDef?.flavorLine ?? '공부해서 쓰러뜨리세요.'}
          </p>

          <div className="mt-3.5 w-full">
            <div className="flex items-center justify-between text-[12px] font-semibold tabular-nums mb-1.5">
              <span className="text-[var(--label-secondary)]">적 HP</span>
              <span className="text-[var(--label-primary)]">
                {rpg.enemy.currentHp} / {rpg.enemy.maxHp}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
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
          </div>
        </div>

        {/* 이전 처치 보상 대기 버튼 (어느 웨이브 보상인지 명확하게 표기!) */}
        {firstReward && (
          <button
            type="button"
            onClick={() => setRewardModalOpen(true)}
            className="btn-press hover-accent mt-4 w-full h-12 rounded-[16px] bg-[var(--system-orange)] text-white text-[13.5px] font-bold flex items-center justify-center gap-2"
          >
            <Gift className="w-4 h-4 shrink-0" strokeWidth={2.3} />
            <span className="truncate">
              W-{firstReward.wave} {firstReward.enemyName} 처치 보상 받기
              {pendingCount > 1 ? ` (+${pendingCount - 1})` : ''}
            </span>
          </button>
        )}

        {/* 최근 전투 로그 */}
        {rpg.lastBattleLog && (
          <p className="mt-3.5 text-[12px] text-[var(--label-secondary)] surface-inset rounded-[12px] px-3 py-2 text-center">
            {rpg.lastBattleLog}
          </p>
        )}
      </section>

      {/* 내 캐릭터 상태 카드 */}
      <section className="surface-card rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11.5px] font-semibold text-[var(--label-secondary)]">
              {rankTier.title}
            </div>
            <h3 className="text-[19px] font-bold text-[var(--label-primary)] leading-tight tabular-nums">
              Lv.{rpg.level}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {rpg.hpPotions > 0 && (
              <button
                type="button"
                disabled={rpg.hp >= rpg.maxHp}
                onClick={() => {
                  const res = onUseHpPotion();
                  onToast(res.message);
                }}
                className="btn-press h-9 px-3 rounded-full bg-[var(--system-green-soft)] text-[var(--system-green)] text-[12.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Heart className="w-3.5 h-3.5" strokeWidth={2.3} />
                포션 ({rpg.hpPotions})
              </button>
            )}
            <button
              type="button"
              onClick={onGoForge}
              className="btn-press h-9 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-semibold inline-flex items-center gap-1"
            >
              <Hammer className="w-3.5 h-3.5" strokeWidth={2.2} />
              공방
            </button>
          </div>
        </div>

        {/* HP & XP 바 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11.5px] font-semibold tabular-nums mb-1">
              <span className="text-[var(--system-green)] inline-flex items-center gap-1">
                <Heart className="w-3 h-3 fill-current" />
                HP
              </span>
              <span className="text-[var(--label-primary)]">
                {rpg.hp}/{rpg.maxHp}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${playerHpPct}%`,
                  backgroundColor: playerHpPct <= 30 ? 'var(--system-red)' : 'var(--system-green)',
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11.5px] font-semibold tabular-nums mb-1">
              <span className="text-[var(--accent)]">XP</span>
              <span className="text-[var(--label-primary)]">{xpPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--surface-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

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
              <button
                key={slot}
                type="button"
                onClick={onGoForge}
                className="btn-press surface-inset rounded-[14px] p-2.5 flex flex-col items-center text-center gap-1.5 border-0 cursor-pointer"
              >
                {def && owned ? (
                  <>
                    <RpgItemVisual
                      iconKey={def.iconKey}
                      upgradeLevel={owned.level}
                      rarity={def.rarity}
                      sizeClass="w-12 h-12"
                      showLevelBadge
                    />
                    <span className="text-[11px] font-semibold text-[var(--label-primary)] truncate w-full">
                      {def.name}
                    </span>
                  </>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-[14px] bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--label-tertiary)]">
                      {slot === 'weapon' ? (
                        <Swords className="w-4.5 h-4.5" />
                      ) : slot === 'armor' ? (
                        <Shield className="w-4.5 h-4.5" />
                      ) : (
                        <Sparkles className="w-4.5 h-4.5" />
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-[var(--label-tertiary)]">
                      {slotLabel} 없음
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* 활성 버프 */}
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
        <div className="pt-2 border-t border-[var(--separator)] flex items-center justify-between gap-2 text-[11.5px] text-[var(--label-secondary)]">
          <span className="tabular-nums">
            최고 W-{rpg.highestWave} · 체크포인트 W-{rpg.checkpointWave}
          </span>
          {rpg.wave > 1 && (
            <button
              type="button"
              onClick={() => {
                const res = onRetreatRpgZone();
                onToast(res.message);
              }}
              className="btn-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] font-semibold shrink-0"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={2.2} />
              이전 구역 파밍
            </button>
          )}
        </div>
      </section>

      <RewardChoiceModal
        open={rewardModalOpen}
        pendingRewards={rpg.pendingRewards}
        onSelect={(choiceId, optionId) => {
          const res = onClaimRpgReward(choiceId, optionId);
          onToast(res.message);
          if (rpg.pendingRewards.length <= 1) {
            setRewardModalOpen(false);
          }
        }}
        onClose={() => setRewardModalOpen(false)}
      />

      <RulebookModal open={rulebookOpen} onClose={handleCloseRulebook} />
    </div>
  );
});
