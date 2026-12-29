import { useState } from 'react';
import { ArrowRight, Gift, Hammer, History, Layers, Package, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { DailyRecord, GachaPullItem, ItemType, RewardHistory, RpgState, SubjectTask } from '../../types';
import { CHEST_DROP_TABLE } from '../../utils/chestRoller';
import { ITEM_META } from '../../utils/itemMeta';
import { GAME_ASSETS } from '../common/ItemIcon';
import { ItemCard } from './ItemCard';
import { ForgeSection } from '../rpg/ForgeSection';
import { GachaShopSection } from '../rpg/GachaShopSection';

interface InventoryViewProps {
  inventory: Record<ItemType, number>;
  history: RewardHistory[];
  realRewards: string[];
  subjects: SubjectTask[];
  todayRecord: DailyRecord;
  pendingDoubleBooster: boolean;
  coins: number;
  rpg: RpgState;
  onCraftShield: () => { ok: boolean; message: string };
  onUseShield: (subjectId: string) => { ok: boolean; message: string };
  onUseDefer: (subjectId: string) => { ok: boolean; message: string };
  onActivateBooster: () => { ok: boolean; message: string };
  onUseRealReward: (rewardName: string) => { ok: boolean; message: string };
  onCraftEquipment: (eqId: string) => { ok: boolean; message: string };
  onUpgradeEquipment: (eqId: string) => { ok: boolean; message: string };
  onEnchantEquipment: (eqId: string) => { ok: boolean; message: string };
  onEquipItem: (eqId: string) => { ok: boolean; message: string };
  onPullGacha: (count: 1 | 10) => { ok: boolean; message: string; items?: GachaPullItem[] };
  onBuyShopItem: (kind: 'potion' | 'shield_shard' | 'defer_ticket') => { ok: boolean; message: string };
  onToast: (message: string) => void;
}

type ModalMode = 'shield' | 'defer' | 'reward' | null;
type InventorySubTab = 'bag' | 'forge' | 'shop';

export function InventoryView({
  inventory,
  history,
  realRewards,
  subjects,
  todayRecord,
  pendingDoubleBooster,
  coins,
  rpg,
  onCraftShield,
  onUseShield,
  onUseDefer,
  onActivateBooster,
  onUseRealReward,
  onCraftEquipment,
  onUpgradeEquipment,
  onEnchantEquipment,
  onEquipItem,
  onPullGacha,
  onBuyShopItem,
  onToast,
}: InventoryViewProps) {
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [subTab, setSubTab] = useState<InventorySubTab>('forge');

  const shardCount = inventory.shield_shard || 0;
  const canCraft = shardCount >= 3;
  const shardProgress = Math.min(3, shardCount);

  const incompleteEntries = todayRecord.entries.filter((e) => !e.isCompleted && !e.isShielded && !e.isDeferred);
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? '과목';

  return (
    <div className="space-y-4">
      {/* 상단 세그먼트 탭: 공방(제작·강화) | 상점·가챠 | 가방 */}
      <div className="surface-card rounded-[20px] p-1.5 grid grid-cols-3 gap-1">
        {(
          [
            { key: 'forge', label: '공방 · 강화', icon: Hammer },
            { key: 'shop', label: '상점 · 가챠', icon: ShoppingBag },
            { key: 'bag', label: '유틸 가방', icon: Package },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`btn-press h-10 rounded-[14px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 ${
                active
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'bg-transparent text-[var(--label-secondary)] hover:bg-[var(--surface-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
              {label}
            </button>
          );
        })}
      </div>

      {subTab === 'forge' && (
        <ForgeSection
          rpg={rpg}
          coins={coins}
          onCraft={onCraftEquipment}
          onUpgrade={onUpgradeEquipment}
          onEnchant={onEnchantEquipment}
          onEquip={onEquipItem}
          onToast={onToast}
        />
      )}

      {subTab === 'shop' && (
        <GachaShopSection
          rpg={rpg}
          coins={coins}
          onPullGacha={onPullGacha}
          onBuyShopItem={onBuyShopItem}
          onToast={onToast}
        />
      )}

      {subTab === 'bag' && (
        <>
      {/* 파편 합체 카드 */}
      <section className="surface-card rounded-[24px] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--label-secondary)]">
              <Layers className="w-3.5 h-3.5" strokeWidth={2.2} />
              파편 합체소
            </div>
            <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-[var(--label-primary)]">
              스트릭 쉴드 파편
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--label-secondary)]">
              파편 3개를 모으면 1과목 스트릭 쉴드 완제품 1개로 합체됩니다.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-[var(--surface-secondary)] text-[14px] font-semibold text-[var(--label-primary)] tabular-nums shrink-0">
            {shardCount} / 3
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 py-2.5 px-3 rounded-[14px] surface-inset">
          <div className="flex flex-col items-center gap-1">
            <img
              src={GAME_ASSETS.fragment}
              alt="스트릭 쉴드 파편"
              draggable={false}
              className="w-14 h-14 object-contain scale-110 select-none pointer-events-none"
            />
            <span className="text-[11px] font-semibold text-[var(--label-secondary)] tabular-nums">
              파편 {shardCount}/3
            </span>
          </div>
          <ArrowRight className="w-4.5 h-4.5 text-[var(--label-tertiary)] shrink-0" strokeWidth={2.2} />
          <div className="flex flex-col items-center gap-1">
            <img
              src={GAME_ASSETS.shield}
              alt="스트릭 쉴드 완제품"
              draggable={false}
              className={`w-14 h-14 object-contain scale-110 select-none pointer-events-none transition-opacity duration-200 ${
                canCraft ? 'opacity-100' : 'opacity-45 grayscale-[30%]'
              }`}
            />
            <span className="text-[11px] font-semibold text-[var(--label-secondary)] tabular-nums">
              완제품 ×{inventory.shield_full}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slot) => (
            <div
              key={slot}
              className="h-2 rounded-full transition-colors duration-200"
              style={{
                backgroundColor: slot < shardProgress ? 'var(--accent)' : 'var(--surface-secondary)',
              }}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={!canCraft}
          onClick={() => {
            const res = onCraftShield();
            onToast(res.message);
          }}
          className="btn-press hover-accent mt-4 w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
        >
          <Sparkles className="w-4 h-4" strokeWidth={2.1} />
          {canCraft ? '완제품 1개로 합체하기' : `파편 ${3 - shardCount}개 더 필요`}
        </button>
      </section>

      {/* 보유 아이템 목록 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13px] font-semibold text-[var(--label-secondary)]">보유 아이템</h2>
          <span className="text-[12px] font-medium text-[var(--label-tertiary)]">상자 드랍 확률 포함</span>
        </div>

        <ItemCard
          itemType="shield_full"
          count={inventory.shield_full}
          disabled={incompleteEntries.length === 0}
          actionLabel="적용"
          onAction={() => setModalMode('shield')}
        />

        <ItemCard
          itemType="defer_ticket"
          count={inventory.defer_ticket}
          disabled={incompleteEntries.length === 0}
          actionLabel="적용"
          onAction={() => setModalMode('defer')}
        />

        <ItemCard
          itemType="double_booster"
          count={inventory.double_booster}
          disabled={pendingDoubleBooster}
          actionLabel={pendingDoubleBooster ? '예약됨' : '예약'}
          onAction={() => {
            const res = onActivateBooster();
            onToast(res.message);
          }}
        />

        <ItemCard
          itemType="real_reward"
          count={inventory.real_reward}
          disabled={realRewards.length === 0}
          actionLabel="사용"
          onAction={() => setModalMode('reward')}
        />

        <ItemCard itemType="shield_shard" count={inventory.shield_shard} />
      </section>

      {/* 드랍 테이블 요약 */}
      <section className="surface-card rounded-[24px] p-4">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--label-primary)]">
          <Gift className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={2} />
          올클리어 상자 확률표
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {CHEST_DROP_TABLE.map((drop) => (
            <div
              key={drop.itemType}
              className="surface-inset rounded-[12px] px-3 py-2 flex items-center justify-between gap-2"
            >
              <span className="text-[12.5px] font-medium text-[var(--label-primary)] truncate">
                {ITEM_META[drop.itemType].shortName}
              </span>
              <span className="text-[12.5px] font-semibold text-[var(--label-secondary)] tabular-nums">
                {drop.weight}%
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 사용/획득 히스토리 */}
      <section className="surface-card rounded-[24px] p-4">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--label-primary)]">
          <History className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={2} />
          아이템 히스토리
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-[13px] text-[var(--label-tertiary)] text-center py-4">
            아직 획득하거나 사용한 아이템 기록이 없습니다.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[var(--separator)] max-h-64 overflow-y-auto">
            {history.slice(0, 30).map((log) => {
              const actionBadge =
                log.action === 'earned'
                  ? { label: '획득', cls: 'bg-[var(--system-green-soft)] text-[var(--system-green)]' }
                  : log.action === 'crafted'
                    ? { label: '합체', cls: 'bg-[var(--system-orange-soft)] text-[var(--system-orange)]' }
                    : { label: '사용', cls: 'bg-[var(--surface-secondary)] text-[var(--label-secondary)]' };
              return (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${actionBadge.cls}`}>
                        {actionBadge.label}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[var(--label-primary)] truncate">
                        {ITEM_META[log.itemType].shortName}
                      </span>
                    </div>
                    {log.note && (
                      <p className="mt-0.5 text-[12px] text-[var(--label-secondary)] truncate">{log.note}</p>
                    )}
                  </div>
                  <span className="text-[11.5px] font-medium text-[var(--label-tertiary)] tabular-nums shrink-0">
                    {log.businessDate.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
        </>
      )}

      {/* 아이템 대상 선택 모달 */}
      {modalMode && (
        <div
          className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalMode(null)}
        >
          <div
            className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-[var(--label-primary)]">
                {modalMode === 'shield'
                  ? '스트릭 쉴드 적용 과목'
                  : modalMode === 'defer'
                    ? '내일로 이월할 과목'
                    : '사용할 현실 보상 선택'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="닫기"
                className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
              {modalMode === 'reward'
                ? realRewards.map((reward) => (
                    <button
                      key={reward}
                      type="button"
                      onClick={() => {
                        const res = onUseRealReward(reward);
                        onToast(res.message);
                        setModalMode(null);
                      }}
                      className="btn-press w-full p-3.5 rounded-[14px] bg-[var(--surface-secondary)] text-left flex items-center justify-between"
                    >
                      <span className="text-[15px] font-semibold text-[var(--label-primary)]">{reward}</span>
                      <span className="text-[12px] font-semibold text-[var(--accent)]">사용</span>
                    </button>
                  ))
                : incompleteEntries.map((entry) => (
                    <button
                      key={entry.subjectId}
                      type="button"
                      onClick={() => {
                        const res =
                          modalMode === 'shield'
                            ? onUseShield(entry.subjectId)
                            : onUseDefer(entry.subjectId);
                        onToast(res.message);
                        setModalMode(null);
                      }}
                      className="btn-press w-full p-3.5 rounded-[14px] bg-[var(--surface-secondary)] text-left flex items-center justify-between"
                    >
                      <span className="text-[15px] font-semibold text-[var(--label-primary)]">
                        {subjectName(entry.subjectId)}
                      </span>
                      <span className="text-[12.5px] font-semibold text-[var(--label-secondary)] tabular-nums">
                        {entry.completedAmount}/{entry.targetAmount}
                      </span>
                    </button>
                  ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
