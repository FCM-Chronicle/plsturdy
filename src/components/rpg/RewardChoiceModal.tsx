import { Sparkles, X } from 'lucide-react';
import type { PendingRewardChoice } from '../../types/rpg';
import { RPG_RARITY_META } from '../../utils/rpgData';
import { RpgItemVisual } from './RpgVisual';

interface RewardChoiceModalProps {
  open: boolean;
  pendingRewards: PendingRewardChoice[];
  onSelect: (choiceId: string, optionId: string) => void;
  onClose: () => void;
}

export function RewardChoiceModal({
  open,
  pendingRewards,
  onSelect,
  onClose,
}: RewardChoiceModalProps) {
  if (!open || pendingRewards.length === 0) return null;

  const current = pendingRewards[0];

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="적 처치 보상 선택"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-modal-in w-full max-w-md rounded-[28px] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />
              W-{current.wave} {current.isBoss ? 'BOSS ' : ''}처치 보상 · 남은 선택 {pendingRewards.length}개
            </div>
            <h3 className="mt-2 text-[19px] font-bold tracking-[-0.02em] text-[var(--label-primary)]">
              3가지 중 1가지를 선택하세요
            </h3>
            <p className="text-[12.5px] text-[var(--label-secondary)] mt-0.5">
              [{current.enemyName}]을(를) 쓰러뜨리고 전리품을 발견했습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="나중에 고르기"
            className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)] shrink-0"
          >
            <X className="w-4.5 h-4.5" strokeWidth={2} />
          </button>
        </div>

        <div className="space-y-2.5">
          {current.options.map((opt) => {
            const rarityMeta = RPG_RARITY_META[opt.rarity];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(current.id, opt.id)}
                className={`btn-press hover-lift w-full p-3.5 rounded-[18px] bg-[var(--surface-secondary)] border ${rarityMeta.borderClass} flex items-center gap-3.5 text-left cursor-pointer`}
              >
                <RpgItemVisual
                  iconKey={opt.iconKey}
                  rarity={opt.rarity}
                  sizeClass="w-13 h-13"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${rarityMeta.badgeClass}`}>
                      {rarityMeta.label}
                    </span>
                    <span className="text-[15px] font-bold text-[var(--label-primary)] truncate">
                      {opt.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--label-secondary)] leading-snug">
                    {opt.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-press w-full h-10 rounded-[12px] bg-[var(--surface-secondary)] text-[var(--label-secondary)] text-[13px] font-semibold"
        >
          나중에 고르기 (큐에 안전 보관됨)
        </button>
      </div>
    </div>
  );
}
