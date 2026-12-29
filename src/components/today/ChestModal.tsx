import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { ChestOpenResult } from '../../hooks/usePlsSturdyStore';
import { ITEM_META, RARITY_STYLE } from '../../utils/itemMeta';
import { GAME_ASSETS, ItemIcon } from '../common/ItemIcon';

interface ChestModalProps {
  result: ChestOpenResult | null;
  onClose: () => void;
}

export function ChestModal({ result, onClose }: ChestModalProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!result) {
      setRevealed(false);
      return;
    }
    setRevealed(false);
    const timer = window.setTimeout(() => setRevealed(true), 520);
    return () => window.clearTimeout(timer);
  }, [result]);

  if (!result) return null;

  const meta = ITEM_META[result.itemType];
  const rarity = RARITY_STYLE[meta.rarity];

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-5"
      role="dialog"
      aria-modal="true"
      aria-label="올클리어 상자 보상"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-6 relative text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="btn-press hover-tint absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
        >
          <X className="w-4.5 h-4.5" strokeWidth={2} />
        </button>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[12px] font-semibold text-[var(--label-secondary)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--system-orange)]" strokeWidth={2.2} />
          {result.label ?? `올클리어 상자 (${result.claimNumber}/${result.maxClaims})`}
        </div>

        {!revealed ? (
          <div className="py-8 flex flex-col items-center">
            <div className="animate-chest-shake w-32 h-32 flex items-center justify-center">
              <img
                src={GAME_ASSETS.box}
                alt="올클리어 상자"
                draggable={false}
                className="w-full h-full object-contain drop-shadow-md select-none pointer-events-none"
              />
            </div>
            <p className="mt-4 text-[15px] font-semibold text-[var(--label-secondary)]">
              상자를 여는 중...
            </p>
          </div>
        ) : (
          <div className="pt-5 pb-2 flex flex-col items-center">
            <div
              className={`w-28 h-28 rounded-[24px] flex items-center justify-center p-2 overflow-hidden ${rarity.iconBgClass}`}
            >
              <ItemIcon
                type={result.itemType}
                className="w-full h-full"
                strokeWidth={1.85}
              />
            </div>

            <span
              className={`mt-4 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${rarity.badgeClass}`}
            >
              {rarity.label} · 확률 {meta.dropRate}%
            </span>

            <h3 className="mt-2.5 text-[20px] font-semibold tracking-tight text-[var(--label-primary)]">
              {meta.name}
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--label-secondary)] max-w-[260px]">
              {meta.description}
            </p>

            <button
              type="button"
              onClick={onClose}
              className="btn-press hover-accent mt-6 w-full h-12 rounded-[14px] bg-[var(--accent)] text-white text-[15px] font-semibold"
            >
              인벤토리에 보관
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
