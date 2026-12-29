import { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  Flame,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import type { SubjectInput } from '../../hooks/usePlsSturdyStore';
import type { DailyRecord, SubjectTask } from '../../types';
import { DAY_LABELS } from '../../utils/dateUtils';
import {
  calculateDailyTarget,
  getDailyMaxFromWeeklyCap,
  previewOverloadSchedule,
} from '../../utils/overloadFormula';
import { SubjectFormModal } from './SubjectFormModal';

interface PlanViewProps {
  subjects: SubjectTask[];
  records: Record<string, DailyRecord>;
  businessDate: string;
  onAddSubject: (input: SubjectInput) => void;
  onUpdateSubject: (id: string, input: SubjectInput) => void;
  onDeleteSubject: (id: string) => void;
  onRedistribute: () => { ok: boolean; message: string };
  onToast: (message: string) => void;
}

export function PlanView({
  subjects,
  records,
  businessDate,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onRedistribute,
  onToast,
}: PlanViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectTask | null>(null);

  const openAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (subject: SubjectTask) => {
    setEditing(subject);
    setModalOpen(true);
  };

  const handleSave = (input: SubjectInput) => {
    if (editing) {
      onUpdateSubject(editing.id, input);
      onToast(`[${input.name}] 과목이 수정되었습니다.`);
    } else {
      onAddSubject(input);
      onToast(`[${input.name}] 과목이 추가되었습니다.`);
    }
  };

  const handleDelete = (subject: SubjectTask) => {
    if (window.confirm(`[${subject.name}] 과목을 삭제할까요? 기존 날짜 기록은 유지됩니다.`)) {
      onDeleteSubject(subject.id);
      onToast(`[${subject.name}] 과목이 삭제되었습니다.`);
    }
  };

  const closeModal = useCallback(() => setModalOpen(false), []);

  const subjectCards = useMemo(
    () =>
      subjects.map((subject) => {
        const todayCalc = calculateDailyTarget(subject, records, businessDate);
        const dailyCap = getDailyMaxFromWeeklyCap(subject);
        const preview = previewOverloadSchedule(subject);
        const nextWeek = preview[1];
        const unit = subject.type === 'lecture' ? '강' : '문제';
        const restLabel =
          subject.restDays.length === 0
            ? '휴식일 없음'
            : `휴식: ${subject.restDays.map((d) => DAY_LABELS[d]).join(', ')}`;

        return { subject, todayCalc, dailyCap, nextWeek, unit, restLabel };
      }),
    [subjects, records, businessDate],
  );

  return (
    <div className="space-y-4">
      {/* 상단 액션 바 */}
      <section className="surface-card rounded-[24px] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--label-primary)]">
              자동 계획 & 과부하 설정
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--label-secondary)] leading-relaxed">
              문제집은 스트릭에 비례해 점진적으로 증가하고, 인강은 고정 페이스로 배치됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="btn-press hover-accent h-10 px-3.5 rounded-[12px] bg-[var(--accent)] text-white flex items-center gap-1.5 text-[14px] font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            과목 추가
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const res = onRedistribute();
            onToast(res.message);
          }}
          className="btn-press mt-4 w-full h-11 rounded-[12px] bg-[var(--surface-secondary)] text-[var(--label-primary)] flex items-center justify-center gap-2 text-[14px] font-semibold"
        >
          <RefreshCw className="w-4 h-4 text-[var(--accent)]" strokeWidth={2} />
          밀린 할당량 이번 주 남은 요일에 1/N 재분배
        </button>
      </section>

      {/* 과목 리스트 */}
      <section className="space-y-3">
        {subjects.length === 0 ? (
          <div className="surface-card rounded-[24px] p-8 text-center">
            <p className="text-[17px] font-semibold text-[var(--label-primary)]">등록된 과목이 없습니다</p>
            <p className="mt-1 text-[14px] text-[var(--label-secondary)]">
              오른쪽 위 과목 추가 버튼으로 첫 학습 계획을 만들어보세요.
            </p>
          </div>
        ) : (
          subjectCards.map(({ subject, todayCalc, dailyCap, nextWeek, unit, restLabel }) => (
              <div key={subject.id} className="surface-card rounded-[20px] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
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
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label-secondary)] text-[11px] font-medium">
                        {restLabel}
                      </span>
                      {subject.deferredAmount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold tabular-nums">
                          내일 이월 +{subject.deferredAmount}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-[17px] font-semibold text-[var(--label-primary)] truncate">
                      {subject.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(subject)}
                      aria-label={`${subject.name} 수정`}
                      className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-secondary)]"
                    >
                      <Pencil className="w-4 h-4" strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(subject)}
                      aria-label={`${subject.name} 삭제`}
                      className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)]"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="surface-inset rounded-[12px] py-2.5 px-2">
                    <div className="text-[11px] font-medium text-[var(--label-secondary)]">현재 목표</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[var(--label-primary)] tabular-nums">
                      {todayCalc.amount}
                      <span className="text-[11px] font-medium text-[var(--label-tertiary)]">{unit}</span>
                    </div>
                  </div>
                  <div className="surface-inset rounded-[12px] py-2.5 px-2">
                    <div className="text-[11px] font-medium text-[var(--label-secondary)]">주간 상한 (일일)</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[var(--label-primary)] tabular-nums">
                      {subject.weeklyCap}
                      <span className="text-[11px] font-medium text-[var(--label-tertiary)]"> ({dailyCap})</span>
                    </div>
                  </div>
                  <div className="surface-inset rounded-[12px] py-2.5 px-2">
                    <div className="text-[11px] font-medium text-[var(--label-secondary)]">스트릭 / 부하Lv</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[var(--label-primary)] tabular-nums inline-flex items-center gap-1 justify-center">
                      <Flame className="w-3.5 h-3.5 text-[var(--system-orange)]" strokeWidth={2.2} />
                      {subject.currentStreak} / {Math.floor(subject.loadLevel)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[12px] text-[var(--label-secondary)] pt-0.5">
                  <div className="inline-flex items-center gap-1.5 font-medium">
                    <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={2.2} />
                    {subject.type === 'lecture'
                      ? `고정 페이스 · 주간 상한 내 배치`
                      : `증가율 ${Math.round(subject.growthRate * 100)}% · 다음 주 예상 ${nextWeek.final}${unit}`}
                  </div>
                  {todayCalc.appliedCap !== 'none' && todayCalc.appliedCap !== 'fixed' && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label-secondary)] text-[10.5px] font-semibold">
                      {todayCalc.appliedCap === 'weekly_cap'
                        ? '상한 캡'
                        : todayCalc.appliedCap === 'acwr'
                          ? 'ACWR 1.3 캡'
                          : '급증 컷'}
                    </span>
                  )}
                </div>
              </div>
          ))
        )}
      </section>

      <SubjectFormModal
        open={modalOpen}
        editing={editing}
        onClose={closeModal}
        onSave={handleSave}
      />
    </div>
  );
}
