import { useState } from 'react';
import { Coins, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { GachaPullItem, RpgState } from '../../types/rpg';
import {
  DEFER_TICKET_SHOP_COST,
  GACHA_SINGLE_COST,
  GACHA_TEN_COST,
  POTION_SHOP_COST,
  RPG_RARITY_META,
  SHIELD_SHARD_SHOP_COST,
} from '../../utils/rpgData';
import { RPG_ASSETS, RpgItemVisual } from './RpgVisual';

interface GachaShopSectionProps {
  rpg: RpgState;
  coins: number;
  onPullGacha: (count: 1 | 10) => { ok: boolean; message: string; items?: GachaPullItem[] };
  onBuyShopItem: (kind: 'potion' | 'shield_shard' | 'defer_ticket') => { ok: boolean; message: string };
  onToast: (message: string) => void;
}

export function GachaShopSection({
  rpg,
  coins,
  onPullGacha,
  onBuyShopItem,
  onToast,
}: GachaShopSectionProps) {
  const [pullResults, setPullResults] = useState<GachaPullItem[] | null>(null);

  const handlePull = (count: 1 | 10) => {
    const res = onPullGacha(count);
    if (!res.ok) {
      onToast(res.message);
      return;
    }
    if (res.items) {
      setPullResults(res.items);
    }
  };

  return (
    <div className="space-y-4">
      {/* 아케인 유물 가챠 배너 */}
      <section className="surface-card rounded-[24px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--accent)]">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />
              아케인 유물 소환
            </div>
            <h2 className="mt-1 text-[19px] font-bold tracking-[-0.02em] text-[var(--label-primary)]">
              장비 · 설계도 · 유물 상자
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--label-secondary)]">
              중복 장비는 자동으로 아케인 가루로 분해됩니다.
            </p>
          </div>
          <img
            src={RPG_ASSETS.box}
            alt="아케인 유물 상자"
            draggable={false}
            className="w-16 h-16 object-contain select-none pointer-events-none shrink-0 rpg-upgrade-img-2"
          />
        </div>

        {/* 천장 카운터 */}
        <div className="grid grid-cols-2 gap-2">
          <div className="surface-inset rounded-[14px] px-3 py-2">
            <div className="text-[11px] font-semibold text-[var(--label-secondary)]">희귀↑ 확정 천장</div>
            <div className="mt-0.5 text-[14px] font-bold text-[var(--system-indigo)] tabular-nums">
              {rpg.gachaPityRare} / 10
            </div>
          </div>
          <div className="surface-inset rounded-[14px] px-3 py-2">
            <div className="text-[11px] font-semibold text-[var(--label-secondary)]">전설 확정 천장</div>
            <div className="mt-0.5 text-[14px] font-bold text-[var(--system-orange)] tabular-nums">
              {rpg.gachaPityLegendary} / 50
            </div>
          </div>
        </div>

        {/* 1회 / 10연 뽑기 버튼 */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={coins < GACHA_SINGLE_COST}
            onClick={() => handlePull(1)}
            className="btn-press h-12 rounded-[14px] bg-[var(--surface-secondary)] text-[var(--label-primary)] font-semibold text-[13.5px] flex flex-col items-center justify-center disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span>1회 소환</span>
            <span className="text-[11px] font-bold text-[var(--system-orange)] tabular-nums">
              {GACHA_SINGLE_COST} 코인
            </span>
          </button>

          <button
            type="button"
            disabled={coins < GACHA_TEN_COST}
            onClick={() => handlePull(10)}
            className="btn-press hover-accent h-12 rounded-[14px] bg-[var(--accent)] text-white font-semibold text-[13.5px] flex flex-col items-center justify-center disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
          >
            <span>10연 소환 (10% 할인)</span>
            <span className="text-[11px] font-bold opacity-90 tabular-nums">
              {GACHA_TEN_COST} 코인
            </span>
          </button>
        </div>

        <p className="text-[11px] text-[var(--label-tertiary)] text-center tabular-nums">
          확률: 일반 50% · 고급 30% · 희귀 13.8% · 영웅 5% · 전설 1.2% (누적 {rpg.totalGachaPulls}회)
        </p>
      </section>

      {/* 정가 코인 상점 */}
      <section className="surface-card rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--label-primary)]">
            <ShoppingBag className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={2.1} />
            코인 상점 (확정 구매)
          </div>
          <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[var(--system-orange)] tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            {coins}
          </span>
        </div>

        {[
          {
            kind: 'potion' as const,
            name: 'HP 회복 포션',
            desc: '체력 +35 즉시 회복 (보유 ' + rpg.hpPotions + '개)',
            cost: POTION_SHOP_COST,
            iconKey: 'potion_hp' as const,
            rarity: 'uncommon' as const,
          },
          {
            kind: 'shield_shard' as const,
            name: '스트릭 쉴드 파편 ×1',
            desc: '3개 모으면 1과목 스트릭 쉴드 완제품 합체',
            cost: SHIELD_SHARD_SHOP_COST,
            iconKey: 'fragment' as const,
            rarity: 'common' as const,
          },
          {
            kind: 'defer_ticket' as const,
            name: '할당량 이월권 ×1',
            desc: '오늘 못 한 1과목을 내일로 안전 이월',
            cost: DEFER_TICKET_SHOP_COST,
            iconKey: 'passCoupon' as const,
            rarity: 'rare' as const,
          },
        ].map((item) => (
          <div
            key={item.kind}
            className="surface-inset rounded-[16px] p-3 flex items-center gap-3"
          >
            <RpgItemVisual iconKey={item.iconKey} rarity={item.rarity} sizeClass="w-12 h-12" />
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-bold text-[var(--label-primary)] truncate">
                {item.name}
              </div>
              <p className="text-[11.5px] text-[var(--label-secondary)] truncate">{item.desc}</p>
            </div>
            <button
              type="button"
              disabled={coins < item.cost}
              onClick={() => {
                const res = onBuyShopItem(item.kind);
                onToast(res.message);
              }}
              className="btn-press hover-accent h-8 px-3 rounded-full bg-[var(--accent)] text-white text-[12px] font-bold tabular-nums shrink-0 disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
            >
              {item.cost}C
            </button>
          </div>
        ))}
      </section>

      {/* 가챠 결과 모달 */}
      {pullResults && (
        <div
          className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="유물 소환 결과"
          onClick={() => setPullResults(null)}
        >
          <div
            className="surface-modal animate-modal-in w-full max-w-md rounded-[28px] p-5 max-h-[85vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-[16px] font-bold text-[var(--label-primary)]">
                <Sparkles className="w-4.5 h-4.5 text-[var(--system-orange)]" />
                유물 소환 결과 ({pullResults.length}회)
              </div>
              <button
                type="button"
                onClick={() => setPullResults(null)}
                aria-label="닫기"
                className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className={pullResults.length === 1 ? 'flex justify-center' : 'grid grid-cols-2 gap-2.5'}>
              {pullResults.map((res) => {
                const rMeta = RPG_RARITY_META[res.rarity];
                return (
                  <div
                    key={res.id}
                    className={`rounded-[18px] p-3 bg-[var(--surface-secondary)] border ${rMeta.borderClass} flex flex-col items-center text-center gap-1.5 ${
                      pullResults.length === 1 ? 'w-full max-w-[260px] py-5' : ''
                    }`}
                  >
                    <RpgItemVisual
                      iconKey={res.iconKey}
                      rarity={res.rarity}
                      upgradeLevel={res.rarity === 'legendary' ? 9 : res.rarity === 'epic' ? 7 : res.rarity === 'rare' ? 5 : 0}
                      sizeClass={pullResults.length === 1 ? 'w-20 h-20' : 'w-14 h-14'}
                    />
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${rMeta.badgeClass}`}>
                      {rMeta.label}
                    </span>
                    <div className="text-[13px] font-bold text-[var(--label-primary)] leading-tight">
                      {res.name}
                    </div>
                    <p className="text-[11px] text-[var(--label-secondary)] leading-snug">
                      {res.subtitle}
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPullResults(null)}
              className="btn-press hover-accent w-full h-11 rounded-[14px] bg-[var(--accent)] text-white text-[14px] font-semibold"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
