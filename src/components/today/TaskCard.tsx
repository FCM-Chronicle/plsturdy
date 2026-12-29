import { memo } from 'react';
import {
  BookOpen,
  CalendarClock,
  Check,
  Flame,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Video,
} from 'lucide-react';
import type { DailyTaskEntry, SubjectTask } from '../../types';

interface TaskCardProps {
  entry: DailyTaskEntry;
  subject: SubjectTask;
  canShield: boolean;
  canDefer: boolean;
  onToggleComplete: (subjectId: string) => void;
  onAdjustProgress: (subjectId: string, delta: number) => void;
  onUseShield: (subjectId: string) => void;
  onUseDefer: (subjectId: string) => void;
  onEdit: (subject: SubjectTask) => void;
  onDelete: (subject: SubjectTask) => void;
}

export const TaskCard = memo(function TaskCard({
  entry,
  subject,
  canShield,
  canDefer,
  onToggleComplete,
  onAdjustProgress,
  onUseShield,
  onUseDefer,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const unit = subject.type === 'lecture' ? '강' : '문제';
  const ratio = entry.targetAmount > 0 ? Math.min(100, Math.round((entry.completedAmount / entry.targetAmount) * 100)) : 0;
  const protectedState = Boolean(entry.isShielded || entry.isDeferred);
  const stepSize = subject.type === 'workbook' && entry.targetAmount >= 20 ? 5 : 1;

  const progressColor = entry.isShielded
    ? 'var(--system-orange)'
    : entry.isDeferred
      ? 'var(--accent)'
      : entry.isCompleted
        ? 'var(--system-green)'
        : 'var(--accent)';

  return (
    <div
      className={`surface-card rounded-[24px] p-4 transition-opacity duration-200 ${
        entry.isCompleted ? 'opacity-80' : ''
      }`}
    >
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => onToggleComplete(entry.subjectId)}
          disabled={protectedState}
          aria-label={entry.isCompleted ? `${subject.name} 완료 취소` : `${subject.name} 완료 체크`}
          className={`btn-press mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            entry.isShielded
              ? 'bg-[var(--system-orange-soft)] text-[var(--system-orange)] cursor-default'
              : entry.isDeferred
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] cursor-default'
                : entry.isCompleted
                  ? 'bg-[var(--system-green)] text-white'
                  : 'bg-transparent border-[1.5px] border-[var(--border-strong)] text-transparent'
          }`}
        >
          {entry.isShielded ? (
            <Shield className="w-3.5 h-3.5" strokeWidth={2.2} />
          ) : entry.isDeferred ? (
            <CalendarClock className="w-3.5 h-3.5" strokeWidth={2.2} />
          ) : (
            <Check className="w-4 h-4" strokeWidth={2.6} />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  subject.type === 'lecture'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--system-indigo-soft)] text-[var(--system-indigo)]'
                }`}
              >
                {subject.type === 'lecture' ? (
                  <Video className="w-3 h-3" strokeWidth={2.2} />
                ) : (
                  <BookOpen className="w-3 h-3" strokeWidth={2.2} />
                )}
                {subject.type === 'lecture' ? '인강' : '문제집'}
              </span>

              {entry.isShielded && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--system-orange-soft)] text-[var(--system-orange)]">
                  쉴드 방어
                </span>
              )}
              {entry.isDeferred && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                  내일로 이월
                </span>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 shrink-0">
              <div className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--label-secondary)] tabular-nums">
                <Flame
                  className={`w-3.5 h-3.5 ${subject.currentStreak > 0 ? 'text-[var(--system-orange)]' : 'text-[var(--label-tertiary)]'}`}
                  strokeWidth={2.2}
                />
                {subject.currentStreak}일
              </div>
              <button
                type="button"
                onClick={() => onEdit(subject)}
                aria-label={`${subject.name} 수정`}
                title="수정"
                className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--label-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer border-0 bg-transparent"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={2.1} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(subject)}
                aria-label={`${subject.name} 삭제`}
                title="삭제"
                className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)] hover:bg-[var(--system-red-soft)] cursor-pointer border-0 bg-transparent"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={2.1} />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <h3
              className={`text-[17px] font-semibold tracking-[-0.01em] truncate ${
                entry.isCompleted ? 'text-[var(--label-secondary)] line-through' : 'text-[var(--label-primary)]'
              }`}
            >
              {subject.name}
            </h3>
            <div className="text-[14px] font-semibold text-[var(--label-primary)] tabular-nums shrink-0">
              {entry.completedAmount}
              <span className="text-[var(--label-tertiary)] font-medium">
                {' '}
                / {entry.targetAmount}
                {unit}
              </span>
            </div>
          </div>

          {/* 진행률 바 */}
          <div className="mt-2 h-2 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${ratio}%`,
                backgroundColor: progressColor,
                transitionTimingFunction: 'var(--ease-apple-out)',
              }}
            />
          </div>

          {/* 하단 컨트롤 */}
          <div className="mt-4 flex items-center justify-between gap-2 flex-wrap">
            {!entry.isCompleted && !protectedState ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdjustProgress(entry.subjectId, -stepSize)}
                  disabled={entry.completedAmount <= 0}
                  aria-label={`${stepSize}${unit} 감소`}
                  className="btn-press h-8 px-2.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] disabled:opacity-35 flex items-center gap-0.5 text-[12px] font-semibold"
                >
                  <Minus className="w-3 h-3" strokeWidth={2.4} />
                  {stepSize}
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustProgress(entry.subjectId, stepSize)}
                  aria-label={`${stepSize}${unit} 증가`}
                  className="btn-press h-8 px-2.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] flex items-center gap-0.5 text-[12px] font-semibold"
                >
                  <Plus className="w-3 h-3" strokeWidth={2.4} />
                  {stepSize}
                </button>
              </div>
            ) : entry.isCompleted && !protectedState ? (
              <button
                type="button"
                onClick={() => onToggleComplete(entry.subjectId)}
                className="btn-press inline-flex items-center gap-1 h-8 px-3 rounded-full bg-[var(--surface-secondary)] text-[var(--label-secondary)] text-[12px] font-semibold"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={2.2} />
                되돌리기
              </button>
            ) : (
              <span className="text-[12px] font-medium text-[var(--label-tertiary)]">
                아이템으로 보호 처리됨
              </span>
            )}

            {!entry.isCompleted && !protectedState && (canShield || canDefer) && (
              <div className="flex items-center gap-2">
                {canShield && (
                  <button
                    type="button"
                    onClick={() => onUseShield(entry.subjectId)}
                    className="btn-press inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-[var(--system-orange-soft)] text-[var(--system-orange)] text-[12px] font-semibold"
                    title="스트릭 쉴드 사용"
                  >
                    <Shield className="w-3 h-3" strokeWidth={2.2} />
                    쉴드
                  </button>
                )}
                {canDefer && (
                  <button
                    type="button"
                    onClick={() => onUseDefer(entry.subjectId)}
                    className="btn-press inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold"
                    title="내일로 이월권 사용"
                  >
                    <CalendarClock className="w-3 h-3" strokeWidth={2.2} />
                    이월
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
