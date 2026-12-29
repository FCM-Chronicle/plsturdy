import { memo } from 'react';
import { Check, Gift, Target, Trophy, X } from 'lucide-react';
import type { QuestStatus } from '../../utils/quests';
import { GAME_ASSETS } from '../common/ItemIcon';

interface QuestsModalProps {
  open: boolean;
  quests: QuestStatus[];
  onClose: () => void;
  onClaim: (quest: QuestStatus) => void;
}

export const QuestsModal = memo(function QuestsModal({
  open,
  quests,
  onClose,
  onClaim,
}: QuestsModalProps) {
  if (!open) return null;

  const dailyQuests = quests.filter((q) => q.category === 'daily');
  const milestoneQuests = quests.filter((q) => q.category === 'milestone');
  const claimableCount = quests.filter((q) => q.completed && !q.claimed).length;

  const renderItem = (q: QuestStatus) => {
    const percent = q.target > 0 ? Math.min(100, Math.round((q.current / q.target) * 100)) : 0;
    const canClaim = q.completed && !q.claimed;

    return (
      <div
        key={q.key}
        className={`rounded-[18px] p-3.5 flex items-center gap-3 transition-colors ${
          canClaim
            ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/25'
            : 'bg-[var(--surface-secondary)]/70 border border-transparent'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${
            q.claimed
              ? 'bg-[var(--system-green)]/15 text-[var(--system-green)]'
              : canClaim
                ? 'bg-[var(--accent)] text-white'
                : 'bg-white/70 text-[var(--label-secondary)]'
          }`}
        >
          {q.claimed ? (
            <Check className="w-5 h-5" strokeWidth={2.5} />
          ) : canClaim ? (
            <img
              src={GAME_ASSETS.box}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="w-7 h-7 object-contain select-none pointer-events-none"
            />
          ) : q.category === 'daily' ? (
            <Target className="w-4.5 h-4.5" strokeWidth={2} />
          ) : (
            <Trophy className="w-4.5 h-4.5" strokeWidth={2} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h4
              className={`text-[14px] font-semibold truncate ${
                q.claimed ? 'text-[var(--label-secondary)] line-through' : 'text-[var(--label-primary)]'
              }`}
            >
              {q.title}
            </h4>
            <span className="text-[11.5px] font-semibold text-[var(--label-secondary)] tabular-nums shrink-0">
              {q.current}/{q.target}
              {q.unit}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--label-secondary)] truncate">{q.description}</p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-black/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                backgroundColor: q.claimed
                  ? 'var(--system-green)'
                  : canClaim
                    ? 'var(--accent)'
                    : 'var(--label-tertiary)',
              }}
            />
          </div>
        </div>

        <div className="shrink-0">
          {q.claimed ? (
            <span className="inline-flex items-center px-2.5 h-8 rounded-full text-[11.5px] font-semibold text-[var(--system-green)] bg-[var(--system-green)]/10">
              수령함
            </span>
          ) : canClaim ? (
            <button
              type="button"
              onClick={() => onClaim(q)}
              className="btn-press hover-accent h-8 px-3 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center gap-1"
            >
              <Gift className="w-3.5 h-3.5" strokeWidth={2.2} />
              받기
            </button>
          ) : (
            <span className="inline-flex items-center px-2.5 h-8 rounded-full text-[11.5px] font-semibold text-[var(--label-tertiary)] bg-black/5">
              진행 중
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="퀘스트 및 마일스톤"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-modal-in w-full max-w-md rounded-[28px] p-5 max-h-[85vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4.5 h-4.5 text-[var(--system-orange)]" strokeWidth={2.2} />
            <h3 className="text-[17px] font-semibold text-[var(--label-primary)]">퀘스트 & 마일스톤</h3>
            {claimableCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-semibold">
                {claimableCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
          >
            <X className="w-4.5 h-4.5" strokeWidth={2} />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-[11.5px] font-semibold text-[var(--label-secondary)] px-1">일일 퀘스트</p>
          <div className="space-y-2">{dailyQuests.map(renderItem)}</div>
        </div>

        <div className="space-y-2">
          <p className="text-[11.5px] font-semibold text-[var(--label-secondary)] px-1">마일스톤</p>
          <div className="space-y-2">{milestoneQuests.map(renderItem)}</div>
        </div>
      </div>
    </div>
  );
});
