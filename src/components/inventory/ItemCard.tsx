import { ITEM_META, RARITY_STYLE } from '../../utils/itemMeta';
import type { ItemType } from '../../types';
import { ItemIcon } from '../common/ItemIcon';

interface ItemCardProps {
  itemType: ItemType;
  count: number;
  disabled?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

export function ItemCard({
  itemType,
  count,
  disabled = false,
  actionLabel = '사용',
  onAction,
}: ItemCardProps) {
  const meta = ITEM_META[itemType];
  const rarity = RARITY_STYLE[meta.rarity];

  return (
    <div className="surface-card rounded-[20px] p-4 flex items-center gap-3.5">
      <div
        className={`w-14 h-14 rounded-[14px] flex items-center justify-center shrink-0 p-1 overflow-hidden ${rarity.iconBgClass}`}
      >
        <ItemIcon
          type={itemType}
          className="w-full h-full"
          strokeWidth={1.9}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <h3 className="text-[15.5px] font-semibold text-[var(--label-primary)] truncate">{meta.name}</h3>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${rarity.badgeClass}`}
          >
            {meta.dropRate}%
          </span>
        </div>
        <p className="mt-1 text-[12.5px] text-[var(--label-secondary)] leading-snug">{meta.description}</p>
      </div>

      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <span className="text-[15px] font-semibold text-[var(--label-primary)] tabular-nums">×{count}</span>
        {onAction && (
          <button
            type="button"
            disabled={disabled || count < 1}
            onClick={onAction}
            className="btn-press h-8 px-3.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
